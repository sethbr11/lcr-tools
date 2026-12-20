/**
 * Warns when Phone Number is unchecked in the Member Directory's Show menu, since that turns off
 * the Text column. Nothing here adds to, clicks, or blocks LCR's own controls.
 */

import { Constants, Dom, Types } from './types';
import { showToast } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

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
