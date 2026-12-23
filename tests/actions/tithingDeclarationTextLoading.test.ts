import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { runTithingDeclarationText } from '@/actions/tithingDeclarationText';
import { Constants, Dom } from '@/actions/tithingDeclarationText/types';
import {
  buildDeclarationTableHtml,
  DOE_CONTACT,
  DOE_RECORD,
  expectLayoutWarningOnly,
  makeContact,
  makeRecord,
  mockPageData,
} from '../helpers/tithingFixtures';
import { mockExtensionStorage } from '../helpers/textingFixtures';
import { settle, waitForAssertion } from '../helpers/waitFor';

const ROWS = [
  { name: 'Smith, John Michael', participantId: '1000001' },
  { name: 'Doe, Jane', participantId: '1000002' },
];

const NEXT_DATA = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
  props: { security: { unit: { orgId: 99999, unitNumber: 12345 } } },
})}</script>`;

/** Placeholder row LCR shows while loading: every column, but no names or radios. */
const PLACEHOLDER_ROW = `<tr>${'<td><div class="skeleton"></div></td>'.repeat(10)}</tr>`;

/** Mounts the page shell (no table yet), like LCR before the table loads. */
function mountShell(): HTMLElement {
  document.body.innerHTML = `${NEXT_DATA}<main><h1>Tithing Declaration</h1><div id="table-slot"></div></main>`;
  return document.getElementById('table-slot') as HTMLElement;
}

/** Returns the number of Text buttons on the page. */
function buttonCount(): number {
  return document.querySelectorAll(`td[${Dom.TEXTING_COLUMN_ATTR}] button`).length;
}

describe('runTithingDeclarationText while LCR loads the table', () => {
  let stop: () => void = () => {};

  beforeEach(() => {
    vi.restoreAllMocks();
    mockExtensionStorage();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    mockPageData(
      [makeRecord(), makeRecord(DOE_RECORD)],
      [
        makeContact(),
        makeContact({ ...DOE_CONTACT, phoneDial: '+15555550102', phoneDisplay: '555-0102' }),
      ]
    );
  });

  afterEach(() => {
    stop();
    stop = () => {};
    document.body.innerHTML = '';
  });

  it('waits for a table that appears after the page', async () => {
    const slot = mountShell();
    stop = runTithingDeclarationText();
    await settle();
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
    expect(browser.runtime.sendMessage).not.toHaveBeenCalled();

    slot.innerHTML = buildDeclarationTableHtml(ROWS);
    await waitForAssertion(() => expect(buttonCount()).toBe(2));
  });

  it('adds nothing and loads nothing while only the header has rendered', async () => {
    const slot = mountShell();
    slot.innerHTML = buildDeclarationTableHtml([]);
    stop = runTithingDeclarationText();
    await settle();
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
    expect(browser.runtime.sendMessage).not.toHaveBeenCalled();

    const fresh = document.createElement('tbody');
    fresh.innerHTML = buildDeclarationTableHtml(ROWS).match(/<tbody>([\s\S]*)<\/tbody>/)![1];
    document.querySelector('table')!.replaceChild(fresh, document.querySelector('tbody')!);
    await waitForAssertion(() => expect(buttonCount()).toBe(2));
    expect(browser.runtime.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('treats placeholder rows as loading, not as a layout change', async () => {
    const slot = mountShell();
    slot.innerHTML = buildDeclarationTableHtml([]);
    document.querySelector('tbody')!.innerHTML = PLACEHOLDER_ROW.repeat(3);
    stop = runTithingDeclarationText();
    await settle();
    expect(document.getElementById(Dom.MAINTENANCE_MODAL_ID)).toBeNull();

    slot.innerHTML = buildDeclarationTableHtml(ROWS);
    await waitForAssertion(() => expect(buttonCount()).toBe(2));
    await settle(Constants.TEXTING_LAYOUT_GRACE_MS + 200);
    expect(document.getElementById(Dom.MAINTENANCE_MODAL_ID)).toBeNull();
    expect(buttonCount()).toBe(2);
  });

  it('warns about a layout change only when unreadable rows outlast the grace period', async () => {
    const slot = mountShell();
    slot.innerHTML = buildDeclarationTableHtml([]);
    document.querySelector('tbody')!.innerHTML = PLACEHOLDER_ROW.repeat(3);
    stop = runTithingDeclarationText();
    await expectLayoutWarningOnly();
  });

  it('stops showing loading when page data fails unexpectedly', async () => {
    vi.spyOn(crypto.subtle, 'digest').mockRejectedValue(new Error('digest unavailable'));
    mountShell().innerHTML = buildDeclarationTableHtml(ROWS);
    stop = runTithingDeclarationText();
    await waitForAssertion(() =>
      expect(
        Array.from(document.querySelectorAll(`td[${Dom.TEXTING_COLUMN_ATTR}]`), (cell) =>
          cell.textContent?.trim()
        )
      ).toEqual([Constants.TEXTING_NO_NUMBER_LABEL, Constants.TEXTING_NO_NUMBER_LABEL])
    );
  });

  it('notices radios LCR ticks without firing events', async () => {
    mountShell().innerHTML = buildDeclarationTableHtml(ROWS);
    stop = runTithingDeclarationText();
    await waitForAssertion(() => expect(buttonCount()).toBe(2));

    const secondRowFull = document
      .querySelectorAll<HTMLTableRowElement>('tbody tr')[1]
      .cells[4].querySelector('input');
    secondRowFull!.checked = true;
    await waitForAssertion(() => expect(buttonCount()).toBe(1));
  });
});
