import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { runTithingDeclarationText } from '@/actions/tithingDeclarationText';
import { Constants, Dom } from '@/actions/tithingDeclarationText/types';
import {
  DECLARATION_HEADERS,
  DOE_CONTACT,
  DOE_RECORD,
  expectLayoutWarningOnly,
  makeContact,
  makeRecord,
  mockExtensionStorage,
  mockPageData,
  mountDeclarationTable,
} from '../helpers/tithingFixtures';
import { waitForAssertion, waitForElement } from '../helpers/waitFor';

const ROWS = [
  { name: 'Smith, John Michael', participantId: '1000001' },
  { name: 'Doe, Jane', participantId: '1000002', declared: 'full' as const },
  { name: 'Member, Test', participantId: '1000003' },
];

/** Adds Next.js page data carrying a synthetic org and unit. */
function addNextData(orgId: number, unitNumber: number): void {
  const script = document.createElement('script');
  script.id = '__NEXT_DATA__';
  script.type = 'application/json';
  script.textContent = JSON.stringify({ props: { security: { unit: { orgId, unitNumber } } } });
  document.body.appendChild(script);
}

/** Returns the Text cell of a body row. */
function textCell(index: number): HTMLTableCellElement | null {
  return document.querySelectorAll<HTMLTableCellElement>(`td[${Dom.TITHING_CELL_ATTR}]`)[index];
}

describe('runTithingDeclarationText', () => {
  let storage: ReturnType<typeof mockExtensionStorage>;
  let stop: () => void = () => {};
  let openedLinks: string[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
    storage = mockExtensionStorage();
    openedLinks = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      openedLinks.push(this.href);
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    mockPageData(
      [
        makeRecord(),
        makeRecord({ ...DOE_RECORD, status: 'FULL' }),
        makeRecord({
          name: 'Test Member',
          nameSort: 'Member, Test',
          participantId: '1000003',
          uuId: 'member-uuid-3',
          hohUuId: 'member-uuid-3',
        }),
      ],
      [
        makeContact(),
        makeContact(DOE_CONTACT),
        makeContact({
          uuid: 'member-uuid-3',
          householdUuid: 'household-uuid-3',
          name: 'Member, Test',
          givenName: 'Test',
          surname: 'Member',
          phoneDial: null,
          phoneDisplay: null,
        }),
      ]
    );
  });

  afterEach(() => {
    stop();
    stop = () => {};
    document.body.innerHTML = '';
  });

  it('adds Text buttons only for households that have not declared', async () => {
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();

    const button = await waitForElement<HTMLButtonElement>(`td[${Dom.TITHING_CELL_ATTR}] button`);
    expect(button.textContent).toBe(Constants.TITHING_BUTTON_LABEL);
    expect(textCell(1)?.textContent).toBe('');
    await waitForAssertion(() =>
      expect(textCell(2)?.textContent).toBe(Constants.TITHING_NO_NUMBER_LABEL)
    );
    expect(document.querySelector(`th[${Dom.TITHING_CELL_ATTR}]`)?.textContent).toBe('Text');
    expect(browser.runtime.sendMessage).toHaveBeenCalledWith({
      type: Constants.DIRECTORY_CONTACTS_MESSAGE_TYPE,
      unitNumber: '12345',
    });
  });

  it('copies the message, opens an sms: link, and marks the household texted', async () => {
    storage.store[Constants.TITHING_SETTINGS_KEY] = { textingMethod: 'sms' };
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();

    const button = await waitForElement<HTMLButtonElement>(`td[${Dom.TITHING_CELL_ATTR}] button`);
    button.click();

    expect(openedLinks).toHaveLength(1);
    expect(openedLinks[0]).toMatch(/^sms:\+15555550101\?body=Hi%20Brother%20Smith!/);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringMatching(/^Hi Brother Smith! /)
    );
    await waitForAssertion(() =>
      expect(textCell(0)?.getAttribute(Dom.TITHING_STATE_ATTR)).toBe(Dom.TITHING_TEXTED_STATE)
    );
    expect(textCell(0)?.textContent).toMatch(/^Texted ✓ /);

    const log = storage.store[Constants.TITHING_LOG_KEY] as Record<string, string>;
    const keys = Object.keys(log);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(log)).not.toContain('member-uuid');
  });

  it('removes a texted mark with the × button without texting again', async () => {
    storage.store[Constants.TITHING_SETTINGS_KEY] = { textingMethod: 'sms' };
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();

    (await waitForElement<HTMLButtonElement>(`td[${Dom.TITHING_CELL_ATTR}] button`)).click();
    const unmark = await waitForElement<HTMLButtonElement>(
      `td[${Dom.TITHING_CELL_ATTR}] button[aria-label="${Constants.TITHING_UNMARK_TITLE}"]`
    );
    expect(unmark.textContent).toBe(Constants.TITHING_UNMARK_LABEL);
    unmark.click();

    await waitForAssertion(() =>
      expect(textCell(0)?.textContent).toBe(Constants.TITHING_BUTTON_LABEL)
    );
    expect(textCell(0)?.getAttribute(Dom.TITHING_STATE_ATTR)).toBe('text');
    expect(storage.store[Constants.TITHING_LOG_KEY]).toEqual({});
    expect(openedLinks).toHaveLength(1);
  });

  it('shows the copy popover in copy mode', async () => {
    storage.store[Constants.TITHING_SETTINGS_KEY] = { textingMethod: 'copy' };
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();

    const button = await waitForElement<HTMLButtonElement>(`td[${Dom.TITHING_CELL_ATTR}] button`);
    button.click();
    const popover = await waitForElement(`#${Dom.TITHING_POPOVER_ID}`);
    expect(popover.textContent).toContain('555-0101');
    expect(popover.textContent).toContain('Hi Brother Smith!');
    expect(openedLinks).toHaveLength(0);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById(Dom.TITHING_POPOVER_ID)).toBeNull();
  });

  it('removes the column and popover on teardown', async () => {
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    await waitForElement(`td[${Dom.TITHING_CELL_ATTR}] button`);

    stop();
    stop = () => {};
    expect(document.querySelectorAll(`[${Dom.TITHING_CELL_ATTR}]`)).toHaveLength(0);
  });

  it('re-renders after React replaces the table body', async () => {
    const table = mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    await waitForElement(`td[${Dom.TITHING_CELL_ATTR}] button`);

    const fresh = mountDeclarationTable(ROWS).tBodies[0];
    addNextData(99999, 12345);
    expect(table.isConnected).toBe(false);
    await waitForAssertion(() =>
      expect(fresh.querySelectorAll(`td[${Dom.TITHING_CELL_ATTR}]`)).toHaveLength(3)
    );
  });

  it('warns once and adds nothing when the table layout changed', async () => {
    mountDeclarationTable(
      ROWS,
      DECLARATION_HEADERS.filter((label) => label !== 'Non')
    );
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    await expectLayoutWarningOnly();
  });

  it('asks for the unit number when it cannot be found', async () => {
    mountDeclarationTable(ROWS);
    stop = runTithingDeclarationText();
    await waitForAssertion(() =>
      expect(document.body.textContent).toContain(Constants.TITHING_UNIT_TOAST)
    );
    expect(document.querySelectorAll(`[${Dom.TITHING_CELL_ATTR}]`)).toHaveLength(0);
  });

  it('warns when the Church Directory is signed out', async () => {
    vi.spyOn(browser.runtime, 'sendMessage').mockResolvedValue({
      ok: false,
      reason: 'signedOut',
    } as never);
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    await waitForAssertion(() =>
      expect(document.body.textContent).toContain(Constants.TITHING_DIRECTORY_SIGNED_OUT_TOAST)
    );
    await waitForAssertion(() =>
      expect(textCell(0)?.textContent).toBe(Constants.TITHING_NO_NUMBER_LABEL)
    );
  });
});
