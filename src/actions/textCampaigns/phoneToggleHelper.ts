/**
 * Ties the Text column to LCR's Show menu on the Member Directory: a hint under the Phone Number
 * checkbox says the Text column needs it, and unchecking it shows a warning. Nothing here clicks
 * or blocks LCR's own controls.
 */

import { Constants, Dom, Types } from './types';
import { createStyledElement, showToast } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Adds the hint under the Phone Number checkbox while the Show menu is open, or removes it.
 *
 * @param show - True while the Text column is in use on the Member Directory.
 */
export function syncPhoneToggleHint(show: boolean): void {
  if (!show) return removePhoneToggleHints();
  const toggle = document.querySelector(Dom.CAMPAIGN_PHONE_TOGGLE_SELECTOR);
  const field = toggle?.closest(Dom.CAMPAIGN_TOGGLE_FIELD_SELECTOR);
  if (!field || field.querySelector(`[${Dom.CAMPAIGN_PHONE_HINT_ATTR}]`)) return;
  const hint = createStyledElement(
    'span',
    Dom.CAMPAIGN_PHONE_HINT_STYLE,
    Constants.CAMPAIGN_PHONE_HINT
  );
  hint.setAttribute(Dom.CAMPAIGN_PHONE_HINT_ATTR, '');
  hint.setAttribute(Dom.TEXTING_UI_ATTR, '');
  field.appendChild(hint);
}

/** Removes every hint added under the Phone Number checkbox. */
export function removePhoneToggleHints(): void {
  document.querySelectorAll(`[${Dom.CAMPAIGN_PHONE_HINT_ATTR}]`).forEach((hint) => hint.remove());
}

/**
 * Warns when the Phone Number checkbox is unchecked while the Text column is in use. Listens
 * only; LCR still hides the column as the user asked.
 *
 * @param shouldWarn - Whether the Text column is in use right now.
 * @returns Function that stops listening.
 */
export function bindPhoneToggleWarning(shouldWarn: () => boolean): Types.CleanupFn {
  const onChange = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.checked) return;
    if (!target.matches(Dom.CAMPAIGN_PHONE_TOGGLE_SELECTOR) || !shouldWarn()) return;
    showToast(Constants.CAMPAIGN_PHONE_HIDDEN_WARNING, { type: 'warning' });
  };
  document.addEventListener('change', onChange, true);
  return () => document.removeEventListener('change', onChange, true);
}
