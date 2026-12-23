import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runTextCampaigns } from '@/actions/textCampaigns';
import { Constants, Dom } from '@/actions/textCampaigns/types';
import {
  DIRECTORY_HEADERS,
  DIRECTORY_PATH,
  makeCampaign,
  mountMemberTable,
  panelStatus,
  SAMPLE_MEMBERS,
  seedCampaigns,
  textCell,
} from '../helpers/campaignFixtures';
import {
  type MockSmsAndClipboard,
  type MockStorage,
  mockExtensionStorage,
  mockSmsAndClipboard,
} from '../helpers/textingFixtures';
import { settle, waitForAssertion } from '../helpers/waitFor';

/** Synthetic copy of LCR's Show menu (sanitized structure, generated IDs dropped). */
const SHOW_MENU_HTML = `<div class="eden-card multi-select__styled-card"><div role="group" aria-label="Show">
  ${['GENDER', 'AGE', 'ADDRESS', 'PHONE', 'EMAIL']
    .map(
      (column) => `<fieldset class="eden-form-part-field-set"><label class="eden-form-part-label">
        <span class="eden-form-part-input"><input class="eden-form-part-input__control" type="checkbox"
        value="COLUMN_${column}" ${column === 'ADDRESS' ? '' : 'checked'}></span>${column}</label></fieldset>`
    )
    .join('')}
</div></div>`;

/** Shortened redraw wait for these tests. */
const SETTLE_MS = 600;

/** Time for the page observer and the refresh debounce to both run. */
const REFRESH_MS = 450;

vi.mock('@/actions/textCampaigns/constants', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/actions/textCampaigns/constants')>();
  return { Constants: { ...mod.Constants, CAMPAIGN_TABLE_SETTLE_MS: 600 } };
});

/** Which rows a column change reaches, to mimic LCR updating the header before the rows. */
type RowPart = 'all' | 'header' | 'body';

/** Inserts a column the way React would when a Show option is checked, before a given cell. */
function insertColumn(
  table: HTMLTableElement,
  header: string,
  beforeIndex: number | null,
  part: RowPart = 'all'
): void {
  for (const row of Array.from(table.rows)) {
    const isHeader = row.parentElement?.tagName === 'THEAD';
    if ((part === 'header' && !isHeader) || (part === 'body' && isHeader)) continue;
    const cell = document.createElement(isHeader ? 'th' : 'td');
    cell.textContent = isHeader ? header : '123 Main St';
    row.insertBefore(cell, beforeIndex === null ? null : row.cells[beforeIndex]);
  }
}

/** Removes the page column with the given header, as React does when a Show option is unchecked. */
function removeColumn(table: HTMLTableElement, header: string): void {
  const index = Array.from(table.tHead?.rows[0].cells ?? []).findIndex(
    (cell) => cell.textContent === header
  );
  for (const row of Array.from(table.rows)) row.cells[index]?.remove();
}

/** Returns the visible warning toast text. */
function warningToast(): string {
  return document.querySelector(`.${Dom.TOAST_ITEM}-warning`)?.textContent ?? '';
}

describe('Text Campaigns with the Member Directory Show menu', () => {
  let storage: MockStorage;
  let sms: MockSmsAndClipboard;
  let stop: () => void = () => {};

  beforeEach(() => {
    vi.restoreAllMocks();
    storage = mockExtensionStorage();
    sms = mockSmsAndClipboard();
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
  });

  afterEach(() => {
    stop();
    stop = () => {};
    document.body.innerHTML = '';
    window.history.replaceState({}, '', '/');
  });

  it('keeps Text buttons and the right number when columns are shown or added at the end', async () => {
    const table = mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForAssertion(() => expect(textCell(2)?.querySelector('button')).toBeTruthy());

    insertColumn(table, 'Address', 3);
    insertColumn(table, 'Notes', null);
    await waitForAssertion(() =>
      expect(table.tHead?.rows[0].lastElementChild?.hasAttribute(Dom.TEXTING_COLUMN_ATTR)).toBe(
        true
      )
    );
    await settle();

    for (const row of Array.from(table.rows)) {
      expect(row.lastElementChild?.hasAttribute(Dom.TEXTING_COLUMN_ATTR)).toBe(true);
    }
    textCell(2)?.querySelector('button')?.click();
    expect(sms.openedLinks[0]).toMatch(/^sms:5555550102\?/);
  });

  it('keeps Text buttons while LCR draws a new column in the header before the rows', async () => {
    const table = mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForAssertion(() => expect(textCell(2)?.querySelector('button')).toBeTruthy());

    insertColumn(table, 'Address', 3, 'header');
    await settle(REFRESH_MS);
    expect([0, 1, 2].map((index) => textCell(index)?.getAttribute(Dom.TEXTING_STATE_ATTR))).toEqual(
      ['text', 'text', 'text']
    );

    insertColumn(table, 'Address', 3, 'body');
    await settle(REFRESH_MS);
    textCell(2)?.querySelector('button')?.click();
    expect(sms.openedLinks[0]).toMatch(/^sms:5555550102\?/);
  });

  it('keeps Text buttons while phone cells are briefly empty, up to a short limit', async () => {
    const table = mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForAssertion(() => expect(textCell(0)?.querySelector('button')).toBeTruthy());
    const phoneCells = Array.from(table.tBodies[0].rows).map((row) => row.cells[3]);

    phoneCells.forEach((cell) => (cell.textContent = ''));
    await settle(REFRESH_MS);
    expect(textCell(0)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe('text');

    await settle(SETTLE_MS);
    await waitForAssertion(() =>
      expect(textCell(0)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe('unavailable')
    );
  });

  it('shows a prompt instead of the maintenance notice when Phone Number is hidden', async () => {
    const table = mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForAssertion(() => expect(textCell(0)?.querySelector('button')).toBeTruthy());

    removeColumn(table, 'Phone Number');
    await waitForAssertion(() =>
      expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_PHONE_HIDDEN)
    );
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(document.getElementById(Dom.MAINTENANCE_MODAL_ID)).toBeNull();

    insertColumn(table, 'Phone Number', 3);
    for (const [index, row] of Array.from(table.tBodies[0].rows).entries()) {
      row.cells[3].textContent = SAMPLE_MEMBERS[index].phone ?? '';
    }
    await waitForAssertion(() => expect(textCell(0)?.querySelector('button')).toBeTruthy());
  });

  it('shows loading, not "No number", while Phone Number comes back header first', async () => {
    const table = mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForAssertion(() => expect(textCell(0)?.querySelector('button')).toBeTruthy());
    removeColumn(table, 'Phone Number');
    await waitForAssertion(() =>
      expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_PHONE_HIDDEN)
    );

    insertColumn(table, 'Phone Number', 3, 'header');
    await settle(REFRESH_MS);
    const states = (): (string | null | undefined)[] =>
      [0, 1, 2].map((index) => textCell(index)?.getAttribute(Dom.TEXTING_STATE_ATTR));
    expect(states()).not.toContain('unavailable');

    for (const [index, row] of Array.from(table.tBodies[0].rows).entries()) {
      const cell = document.createElement('td');
      cell.textContent = SAMPLE_MEMBERS[index].phone ?? '';
      row.insertBefore(cell, row.cells[3]);
    }
    await settle(REFRESH_MS);
    expect(states()).toEqual(['text', 'text', 'text']);
  });

  it('warns when Phone Number is unchecked, without adding anything to the Show menu', async () => {
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    document.body.insertAdjacentHTML('afterbegin', SHOW_MENU_HTML);
    const menuBefore = document.querySelector('fieldset')?.innerHTML;
    stop = runTextCampaigns();
    const phone = document.querySelector<HTMLInputElement>('input[value="COLUMN_PHONE"]');

    await waitForAssertion(() => expect(textCell(0)?.querySelector('button')).toBeTruthy());
    expect(document.querySelector('fieldset')?.innerHTML).toBe(menuBefore);

    phone?.click();
    expect(phone?.checked).toBe(false);
    expect(warningToast()).toContain(Constants.CAMPAIGN_PHONE_HIDDEN_WARNING);
  });

  it('shows no warning while no campaign is selected', async () => {
    seedCampaigns(storage, [makeCampaign()], null);
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    document.body.insertAdjacentHTML('afterbegin', SHOW_MENU_HTML);
    stop = runTextCampaigns();
    await waitForAssertion(() => expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_CHOOSE));

    document.querySelector<HTMLInputElement>('input[value="COLUMN_PHONE"]')?.click();
    expect(warningToast()).toBe('');
  });
});
