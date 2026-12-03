/**
 * Reads, validates, and saves Tithing Declaration Texts settings in browser.storage.local.
 * Shared by the content script and the popup settings view.
 */

import { browser } from 'wxt/browser';
import { Constants, Regex, Types } from './types';
import { isPlainRecord } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Returns the default settings used before anything is saved.
 *
 * @returns Fresh default settings object.
 */
export function getDefaultTithingTextSettings(): Types.TithingTextSettings {
  return {
    template: Constants.TITHING_DEFAULT_TEMPLATE,
    schedulingUrl: '',
    greetingStyle: Constants.TITHING_DEFAULT_GREETING_STYLE,
    textingMethod: Constants.TITHING_DEFAULT_TEXTING_METHOD,
    resetMode: Constants.TITHING_DEFAULT_RESET_MODE,
    resetMonth: Constants.TITHING_DEFAULT_RESET_MONTH,
    resetDay: Constants.TITHING_DEFAULT_RESET_DAY,
    unitNumber: '',
  };
}

/**
 * Validates an unknown stored value field by field, falling back to defaults for anything
 * missing or malformed.
 *
 * @param value - Raw value read from storage (or a settings object to clean up).
 * @returns Complete, valid settings.
 */
export function normalizeTithingTextSettings(value: unknown): Types.TithingTextSettings {
  const defaults = getDefaultTithingTextSettings();
  if (!isPlainRecord(value)) return defaults;

  const template = typeof value.template === 'string' ? value.template : '';
  const schedulingUrl = typeof value.schedulingUrl === 'string' ? value.schedulingUrl.trim() : '';
  const unitNumber = typeof value.unitNumber === 'string' ? value.unitNumber.trim() : '';

  return {
    template: template.trim() ? template : defaults.template,
    schedulingUrl: Regex.HTTP_URL.test(schedulingUrl) ? schedulingUrl : '',
    greetingStyle: value.greetingStyle === 'firstName' ? 'firstName' : defaults.greetingStyle,
    textingMethod: isTextingMethod(value.textingMethod)
      ? value.textingMethod
      : defaults.textingMethod,
    resetMode: value.resetMode === 'pageLoad' ? 'pageLoad' : defaults.resetMode,
    resetMonth: clampWhole(value.resetMonth, Constants.TITHING_MONTHS_IN_YEAR, defaults.resetMonth),
    resetDay: clampWhole(value.resetDay, Constants.TITHING_MAX_DAY_OF_MONTH, defaults.resetDay),
    unitNumber: Regex.PURE_UNIT_DIGITS.test(unitNumber) ? unitNumber : '',
  };
}

/**
 * Loads the saved settings, or defaults when none are saved or storage is unavailable.
 *
 * @returns Promise resolving to complete, valid settings.
 */
export async function getTithingTextSettings(): Promise<Types.TithingTextSettings> {
  if (!browser?.storage?.local) return getDefaultTithingTextSettings();
  try {
    const result = await browser.storage.local.get(Constants.TITHING_SETTINGS_KEY);
    return normalizeTithingTextSettings(result[Constants.TITHING_SETTINGS_KEY]);
  } catch (err) {
    console.error('LCR Tools: Failed to read tithing text settings:', err);
    return getDefaultTithingTextSettings();
  }
}

/**
 * Validates and saves settings.
 *
 * @param settings - Settings to save.
 * @returns Promise resolving to true when saved.
 */
export async function saveTithingTextSettings(
  settings: Types.TithingTextSettings
): Promise<boolean> {
  if (!browser?.storage?.local) return false;
  try {
    const clean = normalizeTithingTextSettings(settings);
    await browser.storage.local.set({ [Constants.TITHING_SETTINGS_KEY]: clean });
    return true;
  } catch (err) {
    console.error('LCR Tools: Failed to save tithing text settings:', err);
    return false;
  }
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Returns true when a value is one of the supported texting methods. */
function isTextingMethod(value: unknown): value is Types.TextingMethod {
  return value === 'auto' || value === 'sms' || value === 'copy';
}

/** Returns a whole number between 1 and max, or the fallback. */
function clampWhole(value: unknown, max: number, fallback: number): number {
  const num = typeof value === 'string' ? Number(value) : value;
  if (typeof num !== 'number' || !Number.isInteger(num) || num < 1 || num > max) return fallback;
  return num;
}
