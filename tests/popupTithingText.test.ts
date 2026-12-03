import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Constants } from '@/actions/tithingDeclarationText/types';
import { Dom } from '@/types';
import {
  readTithingTextForm,
  renderTithingTextSettings,
  setupTithingTextManager,
} from '@/entrypoints/popup/popupTithingTextHelper';
import { mockExtensionStorage } from './helpers/tithingFixtures';
import { waitForAssertion } from './helpers/waitFor';

/** Sets a form control's value and fires an input event. */
function type(id: string, value: string): void {
  const element = document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
  element.value = value;
  element.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('popup Tithing Declaration Texts settings', () => {
  let storage: ReturnType<typeof mockExtensionStorage>;
  const switchView = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    switchView.mockClear();
    storage = mockExtensionStorage();
    document.body.innerHTML = `
      <div id="settings-view"><button id="${Dom.TITHING_TEXT_BUTTON_ID}"></button></div>
      <div id="${Dom.TITHING_TEXT_VIEW_ID}" class="popup-view" style="display: none"></div>
    `;
    setupTithingTextManager(switchView);
  });

  it('opens from the More page and returns to it', () => {
    document.getElementById(Dom.TITHING_TEXT_BUTTON_ID)?.click();
    expect(switchView).toHaveBeenCalledWith('tithingText');
    document.getElementById(Dom.TITHING_TEXT_BACK_BUTTON_ID)?.click();
    expect(switchView).toHaveBeenCalledWith('settings');
  });

  it('loads defaults and shows a synthetic preview', async () => {
    await renderTithingTextSettings();
    expect(readTithingTextForm()).toMatchObject({
      greetingStyle: 'formal',
      textingMethod: 'auto',
      resetMode: 'annual',
      resetMonth: 1,
      resetDay: 15,
    });
    const preview = document.getElementById(Dom.TITHING_TEXT_PREVIEW_ID)?.textContent || '';
    expect(preview).toMatch(/^Hi Brother Smith! /);
    expect(preview).not.toContain('{schedulingLink}');
  });

  it('updates the preview and hides the reset date for page-reload mode', async () => {
    await renderTithingTextSettings();
    type(Dom.TITHING_TEXT_GREETING_ID, 'firstName');
    type(Dom.TITHING_TEXT_URL_ID, 'https://example.com/book');
    type(Dom.TITHING_TEXT_RESET_MODE_ID, 'pageLoad');
    const preview = document.getElementById(Dom.TITHING_TEXT_PREVIEW_ID)?.textContent || '';
    expect(preview).toMatch(/^Hi John! /);
    expect(preview).toContain('https://example.com/book');
    expect(document.getElementById(Dom.TITHING_TEXT_RESET_DATE_ROW_ID)?.style.display).toBe('none');
  });

  it('saves valid settings', async () => {
    await renderTithingTextSettings();
    type(Dom.TITHING_TEXT_TEMPLATE_ID, 'Hello {greeting}');
    type(Dom.TITHING_TEXT_METHOD_ID, 'copy');
    type(Dom.TITHING_TEXT_UNIT_ID, '12345');
    document.getElementById(Dom.TITHING_TEXT_SAVE_ID)?.click();
    await waitForAssertion(() =>
      expect(storage.store[Constants.TITHING_SETTINGS_KEY]).toMatchObject({
        template: 'Hello {greeting}',
        textingMethod: 'copy',
        unitNumber: '12345',
      })
    );
  });

  it('refuses an invalid scheduling link or unit number', async () => {
    await renderTithingTextSettings();
    type(Dom.TITHING_TEXT_URL_ID, 'example.com');
    document.getElementById(Dom.TITHING_TEXT_SAVE_ID)?.click();
    expect(storage.store[Constants.TITHING_SETTINGS_KEY]).toBeUndefined();

    type(Dom.TITHING_TEXT_URL_ID, '');
    type(Dom.TITHING_TEXT_UNIT_ID, 'abc');
    document.getElementById(Dom.TITHING_TEXT_SAVE_ID)?.click();
    expect(storage.store[Constants.TITHING_SETTINGS_KEY]).toBeUndefined();
    expect(document.getElementById(Dom.TITHING_TEXT_STATUS_ID)?.textContent).toBe(
      Constants.TITHING_INVALID_UNIT
    );
  });

  it('clears texted marks', async () => {
    storage.store[Constants.TITHING_LOG_KEY] = { abc: new Date().toISOString() };
    document.getElementById(Dom.TITHING_TEXT_CLEAR_ID)?.click();
    await waitForAssertion(() => expect(storage.store[Constants.TITHING_LOG_KEY]).toBeUndefined());
  });
});
