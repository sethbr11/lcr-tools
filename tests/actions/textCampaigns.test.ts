import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { runTextCampaigns } from '@/actions/textCampaigns';
import { Constants, Dom } from '@/actions/textCampaigns/types';
import {
  DIRECTORY_HEADERS,
  DIRECTORY_PATH,
  makeCampaign,
  mountMemberTable,
  panelStatus,
  REPORT_HEADERS,
  REPORT_NO_PHONE_HEADERS,
  REPORT_PATH,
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
import { settle, waitForAssertion, waitForElement } from '../helpers/waitFor';

/** Long enough for the page observer and debounced refresh to run again. */
const REFRESH_SETTLE_MS = 500;

/** Second synthetic campaign. */
const OTHER = makeCampaign({ id: 'cccc3333', salt: 'dddd4444', name: 'Ward social' });

/** Waits for a row's Text cell to reach a rendered state. */
async function waitForState(index: number, state: string): Promise<void> {
  await waitForAssertion(() =>
    expect(textCell(index)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe(state)
  );
}

/** Returns a row's first button. */
function rowButton(index: number): HTMLButtonElement {
  const button = textCell(index)?.querySelector('button');
  if (!button) throw new Error(`Row ${index} has no button`);
  return button;
}

describe('runTextCampaigns', () => {
  let storage: MockStorage;
  let sms: MockSmsAndClipboard;
  let stop: () => void = () => {};

  beforeEach(() => {
    vi.restoreAllMocks();
    storage = mockExtensionStorage();
    sms = mockSmsAndClipboard();
  });

  afterEach(() => {
    stop();
    stop = () => {};
    document.body.innerHTML = '';
    window.history.replaceState({}, '', '/');
  });

  it('shows the panel without a Text column until a campaign exists', async () => {
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();

    await waitForAssertion(() =>
      expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_NO_CAMPAIGNS)
    );
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
    expect(
      (document.getElementById(Dom.CAMPAIGN_EDIT_BUTTON_ID) as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('adds Text buttons for the selected campaign and counts the page', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();

    await waitForState(0, 'text');
    expect(document.querySelector(`th[${Dom.TEXTING_COLUMN_ATTR}]`)?.textContent).toBe('Text');
    expect(textCell(3)?.textContent).toBe(Constants.TEXTING_NO_NUMBER_LABEL);
    await waitForAssertion(() =>
      expect(panelStatus()).toBe('0 of 3 texted on this page · 1 with no number')
    );
  });

  it('texts a member, marks them, and flags the shared number on the next row', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(0, 'text');

    rowButton(0).click();

    expect(sms.openedLinks).toEqual([
      `sms:5555550101?body=${encodeURIComponent('Hi Brother Smith! Join us Friday.')}`,
    ]);
    expect(sms.writeText).toHaveBeenCalledWith('Hi Brother Smith! Join us Friday.');
    await waitForState(0, Dom.TEXTING_TEXTED_STATE);
    await waitForAssertion(() =>
      expect(textCell(1)?.textContent).toContain(Constants.CAMPAIGN_NUMBER_TEXTED_PREFIX)
    );
    expect(textCell(1)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe('text');
    expect(panelStatus()).toContain('1 of 3 texted');

    const saved = JSON.stringify(storage.store[Constants.CAMPAIGN_MARKS_KEY]);
    expect(saved).not.toMatch(/5555550101|Smith|John/);
  });

  it('does not text a row that LCR reused for someone else before the column caught up', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(0, 'text');
    const button = rowButton(0);
    const cells = document.querySelector<HTMLTableRowElement>('tbody tr')?.cells;
    if (!cells) throw new Error('No row');
    cells[0].textContent = 'Example, Pat';
    cells[3].textContent = '555-555-0109';

    button.click();

    expect(sms.openedLinks).toEqual([]);
    await waitForAssertion(() => expect(rowButton(0)).not.toBe(button));
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toBeUndefined();
  });

  it('shows an error and leaves the row unmarked when the mark cannot be saved', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(0, 'text');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(browser.storage.local, 'set').mockRejectedValueOnce(new Error('quota'));

    rowButton(0).click();

    await waitForAssertion(() =>
      expect(document.querySelector(`.${Dom.TOAST_ITEM}-error`)?.textContent).toContain(
        Constants.CAMPAIGN_MARK_SAVE_FAILED
      )
    );
    expect(textCell(0)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe('text');
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toBeUndefined();
  });

  it('keeps focus on the row after Text redraws its cell', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(0, 'text');
    rowButton(0).focus();

    rowButton(0).click();

    await waitForState(0, Dom.TEXTING_TEXTED_STATE);
    expect(document.activeElement).toBe(rowButton(0));
  });

  it('enables × again when removing a mark cannot be saved', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(2, 'text');
    rowButton(2).click();
    await waitForState(2, Dom.TEXTING_TEXTED_STATE);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(browser.storage.local, 'set').mockRejectedValueOnce(new Error('quota'));
    const unmark = () => textCell(2)?.querySelectorAll('button')[1];

    unmark()?.click();

    await waitForAssertion(() =>
      expect(document.querySelector(`.${Dom.TOAST_ITEM}-error`)).toBeTruthy()
    );
    await waitForAssertion(() => expect(unmark()?.disabled).toBe(false));
    expect(textCell(2)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe(Dom.TEXTING_TEXTED_STATE);
  });

  it('turns the Text column off instead of retrying when rows cannot be hashed', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const digest = vi.spyOn(crypto.subtle, 'digest').mockRejectedValue(new Error('unsupported'));
    stop = runTextCampaigns();

    await waitForAssertion(() => expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_UNSUPPORTED));
    const calls = digest.mock.calls.length;
    await settle(REFRESH_SETTLE_MS);
    expect(digest.mock.calls.length).toBe(calls);
    expect(textCell(0)).toBeFalsy();
  });

  it('removes a texted mark with ×', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(2, 'text');
    rowButton(2).click();
    await waitForState(2, Dom.TEXTING_TEXTED_STATE);

    textCell(2)?.querySelectorAll('button')[1].click();

    await waitForState(2, 'text');
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toEqual({ aaaa1111: {} });
  });

  it('remembers members by phone number across the directory and custom reports', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(2, 'text');
    rowButton(2).click();
    await waitForState(2, Dom.TEXTING_TEXTED_STATE);
    stop();

    mountMemberTable(
      REPORT_PATH,
      [{ name: 'Doe, Jane', phone: '+1 555-555-0102', gender: 'F' }],
      REPORT_HEADERS
    );
    stop = runTextCampaigns();
    await waitForState(0, Dom.TEXTING_TEXTED_STATE);
  });

  it('switches campaigns from the panel and hides the column for none', async () => {
    seedCampaigns(storage, [makeCampaign(), OTHER], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(0, 'text');
    rowButton(0).click();
    await waitForState(0, Dom.TEXTING_TEXTED_STATE);

    const select = document.getElementById(Dom.CAMPAIGN_SELECT_ID) as HTMLSelectElement;
    select.value = OTHER.id;
    select.dispatchEvent(new Event('change'));
    await waitForState(0, 'text');
    expect(storage.store[Constants.CAMPAIGN_STORE_KEY]).toMatchObject({ activeId: OTHER.id });

    select.value = '';
    select.dispatchEvent(new Event('change'));
    await waitForAssertion(() =>
      expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0)
    );
    expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_CHOOSE);
  });

  it('follows campaign and mark changes made in other tabs', async () => {
    seedCampaigns(storage, [makeCampaign(), OTHER], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForState(2, 'text');
    rowButton(2).click();
    await waitForState(2, Dom.TEXTING_TEXTED_STATE);

    storage.emitChange(Constants.CAMPAIGN_MARKS_KEY, { aaaa1111: {} });
    await waitForState(2, 'text');

    const store = storage.store[Constants.CAMPAIGN_STORE_KEY] as Record<string, unknown>;
    storage.emitChange(Constants.CAMPAIGN_STORE_KEY, { ...store, activeId: null });
    await waitForAssertion(() => expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_CHOOSE));
    expect(textCell(0)).toBeUndefined();
  });

  it('asks for a phone field on a custom report without one', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(REPORT_PATH, SAMPLE_MEMBERS, REPORT_NO_PHONE_HEADERS);
    stop = runTextCampaigns();

    await waitForAssertion(() =>
      expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_MISSING_PHONE)
    );
    await settle();
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
    expect(document.getElementById(Dom.MAINTENANCE_MODAL_ID)).toBeNull();
  });

  it('stops with the maintenance notice when the directory table changes', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, ['Gender', 'Age', 'Phone Number']);
    stop = runTextCampaigns();

    await waitForAssertion(() =>
      expect(document.getElementById(Dom.MAINTENANCE_MODAL_ID)?.textContent).toContain(
        Constants.CAMPAIGN_LAYOUT_REASON
      )
    );
    expect(document.getElementById(Dom.CAMPAIGN_PANEL_ID)).toBeNull();
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
  });

  it('removes the panel and column on teardown', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    stop = runTextCampaigns();
    await waitForElement(`td[${Dom.TEXTING_COLUMN_ATTR}] button`);

    stop();
    stop = () => {};

    expect(document.getElementById(Dom.CAMPAIGN_PANEL_ID)).toBeNull();
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
  });
});
