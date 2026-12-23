import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runTextCampaigns } from '@/actions/textCampaigns';
import { Constants, Dom, type Types } from '@/actions/textCampaigns/types';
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
import { waitForAssertion, waitForElement } from '../helpers/waitFor';

/** Clicks a panel button by ID. */
function clickPanel(id: string): void {
  (document.getElementById(id) as HTMLButtonElement).click();
}

/** Types a value into an editor field and fires input. */
function typeInto(id: string, value: string): void {
  const field = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement;
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Clicks an editor footer button by its label. */
function clickEditorButton(label: string): void {
  const editor = document.getElementById(Dom.CAMPAIGN_EDITOR_ID);
  const button = Array.from(editor?.querySelectorAll('button') ?? []).find(
    (candidate) => candidate.textContent === label
  );
  if (!button) throw new Error(`No ${label} button`);
  button.click();
}

/** Answers the open confirmation dialog. */
async function answerConfirmation(confirm: boolean): Promise<void> {
  const id = confirm ? '#lcr-tools-confirm-btn' : '#lcr-tools-cancel-btn';
  (await waitForElement<HTMLButtonElement>(id)).click();
}

/** Waits for the first row's Text button (after campaigns load and keys are hashed). */
async function waitForTextButton(): Promise<void> {
  await waitForElement(`td[${Dom.TEXTING_COLUMN_ATTR}] button`);
}

/** Returns the saved campaigns. */
function savedStore(storage: MockStorage): Types.CampaignStore {
  return storage.store[Constants.CAMPAIGN_STORE_KEY] as Types.CampaignStore;
}

describe('Text Campaigns editor', () => {
  let storage: MockStorage;
  let sms: MockSmsAndClipboard;
  let stop: () => void = () => {};

  beforeEach(() => {
    vi.restoreAllMocks();
    storage = mockExtensionStorage();
    sms = mockSmsAndClipboard();
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
  });

  afterEach(() => {
    stop();
    stop = () => {};
    document.body.innerHTML = '';
    window.history.replaceState({}, '', '/');
  });

  it('creates and selects a campaign, previewing the message as it is typed', async () => {
    stop = runTextCampaigns();
    await waitForAssertion(() =>
      expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_NO_CAMPAIGNS)
    );

    clickPanel(Dom.CAMPAIGN_NEW_BUTTON_ID);
    await waitForElement(`#${Dom.CAMPAIGN_EDITOR_ID}`);
    clickEditorButton(Constants.CAMPAIGN_SAVE_LABEL);
    await waitForAssertion(() =>
      expect(document.getElementById(Dom.CAMPAIGN_ERROR_ID)?.textContent).toBe(
        Constants.CAMPAIGN_NAME_REQUIRED
      )
    );

    typeInto(Dom.CAMPAIGN_NAME_INPUT_ID, 'Ward social');
    typeInto(Dom.CAMPAIGN_MESSAGE_INPUT_ID, 'Hello {firstName}!\nRSVP: {link}');
    expect(document.getElementById(Dom.CAMPAIGN_PREVIEW_ID)?.textContent).toBe('Hello John!');
    typeInto(Dom.CAMPAIGN_LINK_INPUT_ID, 'https://example.com/rsvp');
    expect(document.getElementById(Dom.CAMPAIGN_PREVIEW_ID)?.textContent).toBe(
      'Hello John!\nRSVP: https://example.com/rsvp'
    );
    clickEditorButton(Constants.CAMPAIGN_SAVE_LABEL);

    await waitForAssertion(() =>
      expect(document.getElementById(Dom.CAMPAIGN_EDITOR_ID)).toBeNull()
    );
    const store = savedStore(storage);
    expect(store.campaigns).toHaveLength(1);
    expect(store.activeId).toBe(store.campaigns[0].id);
    await waitForTextButton();
  });

  it('edits the selected campaign and texts with the new message', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    stop = runTextCampaigns();
    await waitForTextButton();

    clickPanel(Dom.CAMPAIGN_EDIT_BUTTON_ID);
    await waitForElement(`#${Dom.CAMPAIGN_EDITOR_ID}`);
    expect((document.getElementById(Dom.CAMPAIGN_NAME_INPUT_ID) as HTMLInputElement).value).toBe(
      'Temple night'
    );
    typeInto(Dom.CAMPAIGN_MESSAGE_INPUT_ID, 'Hey {greeting}');
    clickEditorButton(Constants.CAMPAIGN_SAVE_LABEL);
    await waitForAssertion(() =>
      expect(savedStore(storage).campaigns[0].message).toBe('Hey {greeting}')
    );

    textCell(0)?.querySelector('button')?.click();
    expect(sms.writeText).toHaveBeenCalledWith('Hey Brother Smith');
    expect(savedStore(storage).campaigns[0].salt).toBe('bbbb2222');
  });

  it('deletes a campaign only after confirmation, forgetting its marks', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    storage.store[Constants.CAMPAIGN_MARKS_KEY] = {
      aaaa1111: { h: { p: '2026-01-01T00:00:00Z' } },
    };
    stop = runTextCampaigns();
    await waitForTextButton();

    clickPanel(Dom.CAMPAIGN_EDIT_BUTTON_ID);
    await waitForElement(`#${Dom.CAMPAIGN_EDITOR_ID}`);
    clickEditorButton(Constants.CAMPAIGN_DELETE_LABEL);
    await answerConfirmation(false);
    expect(document.getElementById(Dom.CAMPAIGN_EDITOR_ID)).not.toBeNull();
    expect(savedStore(storage).campaigns).toHaveLength(1);

    clickEditorButton(Constants.CAMPAIGN_DELETE_LABEL);
    await answerConfirmation(true);
    await waitForAssertion(() => expect(savedStore(storage).campaigns).toHaveLength(0));
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toEqual({});
    await waitForAssertion(() => expect(textCell(0)).toBeUndefined());
    expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_NO_CAMPAIGNS);
  });

  it('deletes the selected campaign from the panel after confirmation', async () => {
    const other = makeCampaign({ id: 'cccc3333', salt: 'dddd4444', name: 'Ward social' });
    seedCampaigns(storage, [makeCampaign(), other], 'aaaa1111');
    stop = runTextCampaigns();
    await waitForTextButton();

    clickPanel(Dom.CAMPAIGN_DELETE_BUTTON_ID);
    await answerConfirmation(false);
    expect(savedStore(storage).campaigns).toHaveLength(2);

    clickPanel(Dom.CAMPAIGN_DELETE_BUTTON_ID);
    await answerConfirmation(true);
    await waitForAssertion(() =>
      expect(savedStore(storage).campaigns.map((campaign) => campaign.id)).toEqual(['cccc3333'])
    );
    await waitForAssertion(() => expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_CHOOSE));
    const deleteButton = document.getElementById(Dom.CAMPAIGN_DELETE_BUTTON_ID);
    expect((deleteButton as HTMLButtonElement).disabled).toBe(true);
  });

  it('resets marks for the selected campaign after confirmation', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    stop = runTextCampaigns();
    await waitForTextButton();
    textCell(0)?.querySelector('button')?.click();
    await waitForAssertion(() =>
      expect(textCell(0)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe(Dom.TEXTING_TEXTED_STATE)
    );

    clickPanel(Dom.CAMPAIGN_RESET_BUTTON_ID);
    await answerConfirmation(true);

    await waitForAssertion(() =>
      expect(textCell(0)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe('text')
    );
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toEqual({});
  });

  it('collapses the panel and remembers it', async () => {
    seedCampaigns(storage, [makeCampaign()], 'aaaa1111');
    stop = runTextCampaigns();
    await waitForAssertion(() => expect(panelStatus()).toContain('0 of 3 texted'));

    clickPanel(Dom.CAMPAIGN_TOGGLE_BUTTON_ID);

    await waitForAssertion(() => expect(savedStore(storage).panelCollapsed).toBe(true));
    await waitForAssertion(() =>
      expect(document.getElementById(Dom.CAMPAIGN_STATUS_ID)?.parentElement?.style.display).toBe(
        'none'
      )
    );
    const toggle = document.getElementById(Dom.CAMPAIGN_TOGGLE_BUTTON_ID);
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(toggle?.getAttribute('aria-label')).toBe(Constants.CAMPAIGN_EXPAND_TITLE);
    expect(document.getElementById(Dom.CAMPAIGN_PANEL_ID)?.textContent).toContain(
      `${Constants.CAMPAIGN_PANEL_TITLE} · 0/3`
    );
  });

  it('leads with New campaign and hides campaign buttons until one is selected', async () => {
    stop = runTextCampaigns();
    await waitForAssertion(() =>
      expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_NO_CAMPAIGNS)
    );
    const create = document.getElementById(Dom.CAMPAIGN_NEW_BUTTON_ID);
    expect(create?.textContent).toBe(Constants.CAMPAIGN_NEW_FIRST_LABEL);
    for (const id of [
      Dom.CAMPAIGN_EDIT_BUTTON_ID,
      Dom.CAMPAIGN_RESET_BUTTON_ID,
      Dom.CAMPAIGN_DELETE_BUTTON_ID,
    ]) {
      expect(document.getElementById(id)?.style.display).toBe('none');
    }
    const pickerRow = document.getElementById(Dom.CAMPAIGN_SELECT_ID)?.parentElement?.parentElement;
    expect(pickerRow?.style.display).toBe('none');
  });

  it('focuses the field at fault when saving fails validation', async () => {
    stop = runTextCampaigns();
    await waitForAssertion(() =>
      expect(panelStatus()).toBe(Constants.CAMPAIGN_STATUS_NO_CAMPAIGNS)
    );
    clickPanel(Dom.CAMPAIGN_NEW_BUTTON_ID);
    await waitForElement(`#${Dom.CAMPAIGN_EDITOR_ID}`);
    const link = document.getElementById(Dom.CAMPAIGN_LINK_INPUT_ID) as HTMLInputElement;
    (document.getElementById(Dom.CAMPAIGN_NAME_INPUT_ID) as HTMLInputElement).value = 'Social';
    link.value = 'example.com';

    clickEditorButton(Constants.CAMPAIGN_SAVE_LABEL);

    await waitForAssertion(() => expect(document.activeElement).toBe(link));
    expect(link.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(Dom.CAMPAIGN_ERROR_ID)?.textContent).toBe(
      Constants.CAMPAIGN_LINK_INVALID
    );
  });
});
