/**
 * Popup settings view for Tithing Declaration Texts: template, scheduling link, greeting,
 * texting method, texted-mark reset, optional unit number, and a live preview.
 */

import { buildMessageContext, renderMessage } from '@/actions/tithingDeclarationText/messageHelper';
import {
  getTithingTextSettings,
  normalizeTithingTextSettings,
  saveTithingTextSettings,
} from '@/actions/tithingDeclarationText/settingsStorage';
import { clearTextedLog } from '@/actions/tithingDeclarationText/textedLogHelper';
import { Constants, Regex, Types } from '@/actions/tithingDeclarationText/types';
import { Dom, Types as BaseTypes } from '@/types';
import { setHtml } from '@/utils';
import { showStatusMessage } from './popupActionHelper';
import { buildTithingTextViewHtml } from './popupTithingTextTemplates';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Injects the settings view and binds its controls and the More-page button.
 *
 * @param switchView - Popup view navigator.
 */
export function setupTithingTextManager(switchView: (target: BaseTypes.PopupView) => void): void {
  const view = document.getElementById(Dom.TITHING_TEXT_VIEW_ID);
  if (!view) return;
  setHtml(view, buildTithingTextViewHtml());

  document
    .getElementById(Dom.TITHING_TEXT_BUTTON_ID)
    ?.addEventListener('click', () => switchView('tithingText'));
  document
    .getElementById(Dom.TITHING_TEXT_BACK_BUTTON_ID)
    ?.addEventListener('click', () => switchView('settings'));

  view.addEventListener('input', updateFormState);
  view.addEventListener('change', updateFormState);
  document.getElementById(Dom.TITHING_TEXT_SAVE_ID)?.addEventListener('click', () => {
    void saveForm();
  });
  document.getElementById(Dom.TITHING_TEXT_CLEAR_ID)?.addEventListener('click', () => {
    void clearTextedLog().then((cleared) =>
      showStatusMessage(
        cleared ? Constants.TITHING_LOG_CLEARED : Constants.TITHING_SETTINGS_SAVE_FAILED,
        !cleared
      )
    );
  });
}

/**
 * Loads saved settings into the form and refreshes the preview.
 *
 * @returns Promise resolving once the form is filled.
 */
export async function renderTithingTextSettings(): Promise<void> {
  const settings = await getTithingTextSettings();
  setValue(Dom.TITHING_TEXT_TEMPLATE_ID, settings.template);
  setValue(Dom.TITHING_TEXT_URL_ID, settings.schedulingUrl);
  setValue(Dom.TITHING_TEXT_GREETING_ID, settings.greetingStyle);
  setValue(Dom.TITHING_TEXT_METHOD_ID, settings.textingMethod);
  setValue(Dom.TITHING_TEXT_RESET_MODE_ID, settings.resetMode);
  setValue(Dom.TITHING_TEXT_RESET_MONTH_ID, String(settings.resetMonth));
  setValue(Dom.TITHING_TEXT_RESET_DAY_ID, String(settings.resetDay));
  setValue(Dom.TITHING_TEXT_UNIT_ID, settings.unitNumber);
  updateFormState();
}

/**
 * Reads the form into a settings object (normalized, so invalid values fall back to defaults).
 *
 * @returns Settings as entered.
 */
export function readTithingTextForm(): Types.TithingTextSettings {
  return normalizeTithingTextSettings({
    template: getValue(Dom.TITHING_TEXT_TEMPLATE_ID),
    schedulingUrl: getValue(Dom.TITHING_TEXT_URL_ID),
    greetingStyle: getValue(Dom.TITHING_TEXT_GREETING_ID),
    textingMethod: getValue(Dom.TITHING_TEXT_METHOD_ID),
    resetMode: getValue(Dom.TITHING_TEXT_RESET_MODE_ID),
    resetMonth: getValue(Dom.TITHING_TEXT_RESET_MONTH_ID),
    resetDay: getValue(Dom.TITHING_TEXT_RESET_DAY_ID),
    unitNumber: getValue(Dom.TITHING_TEXT_UNIT_ID),
  });
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Validates and saves the form, reporting the result in the status banner. */
async function saveForm(): Promise<void> {
  const url = getValue(Dom.TITHING_TEXT_URL_ID).trim();
  const unit = getValue(Dom.TITHING_TEXT_UNIT_ID).trim();
  if (url && !Regex.HTTP_URL.test(url)) {
    showStatusMessage(Constants.TITHING_INVALID_URL, true);
    return;
  }
  if (unit && !Regex.PURE_UNIT_DIGITS.test(unit)) {
    showStatusMessage(Constants.TITHING_INVALID_UNIT, true);
    return;
  }
  const saved = await saveTithingTextSettings(readTithingTextForm());
  showStatusMessage(
    saved ? Constants.TITHING_SETTINGS_SAVED : Constants.TITHING_SETTINGS_SAVE_FAILED,
    !saved
  );
}

/** Shows the reset date only for yearly resets and refreshes the preview. */
function updateFormState(): void {
  const settings = readTithingTextForm();
  const dateRow = document.getElementById(Dom.TITHING_TEXT_RESET_DATE_ROW_ID);
  if (dateRow) dateRow.style.display = settings.resetMode === 'annual' ? '' : 'none';

  const preview = document.getElementById(Dom.TITHING_TEXT_PREVIEW_ID);
  if (!preview) return;
  const recipient = {
    firstName: Constants.TITHING_PREVIEW_FIRST_NAME,
    lastName: Constants.TITHING_PREVIEW_LAST_NAME,
    gender: Constants.TITHING_PREVIEW_GENDER,
  };
  const context = buildMessageContext(recipient, settings, new Date().getFullYear());
  preview.textContent = renderMessage(settings.template, context);
}

/** Reads a form control's value, or an empty string. */
function getValue(id: string): string {
  const element = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
  return element?.value ?? '';
}

/** Sets a form control's value. */
function setValue(id: string, value: string): void {
  const element = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
  if (element) element.value = value;
}
