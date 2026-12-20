/**
 * Keeps an active session in sync with campaigns and texted marks changed in any tab, re-fits
 * the Text column when the window resizes, and warns when Phone Number is hidden.
 */

import { browser } from 'wxt/browser';
import { pickCampaignMarks } from './campaignMarksHelper';
import { normalizeCampaignStore } from './campaignStorage';
import { getPageKind } from './pageContractHelper';
import { bindPhoneToggleWarning } from './phoneToggleHelper';
import { applyStore, getActiveCampaign, useCampaignMarks } from './sessionHelper';
import { Constants, Types } from './types';
import { observePageMutations } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Listens for LCR re-rendering the page, campaign and texted-mark changes from any tab, window
 * resizes, and the Member Directory's Phone Number checkbox being unchecked while a campaign is
 * selected.
 *
 * @param state - Session state.
 * @param onChange - Re-render callback.
 * @returns Function that removes every listener.
 */
export function bindSessionListeners(
  state: Types.SessionState,
  onChange: Types.RefreshCallback
): Types.CleanupFn {
  const onStorage = (changes: Types.StorageChanges, areaName: string): void => {
    if (areaName !== 'local' || !state.active || state.disabled) return;
    const storeChange = changes[Constants.CAMPAIGN_STORE_KEY];
    if (storeChange) {
      void applyStore(state, normalizeCampaignStore(storeChange.newValue)).then(onChange);
      return;
    }
    const marksChange = changes[Constants.CAMPAIGN_MARKS_KEY];
    const activeId = state.store?.activeId;
    if (!marksChange || !activeId) return;
    useCampaignMarks(state, activeId, pickCampaignMarks(marksChange.newValue, activeId));
    onChange();
  };

  const storageEvents = browser?.storage?.onChanged;
  storageEvents?.addListener(onStorage);
  window.addEventListener('resize', onChange);
  const stopPhoneWarning = bindPhoneToggleWarning(
    () =>
      state.active &&
      !state.disabled &&
      getPageKind(window.location.href) === 'directory' &&
      getActiveCampaign(state) !== null
  );

  const stopObserving = observePageMutations(onChange);

  return () => {
    stopObserving();
    storageEvents?.removeListener(onStorage);
    window.removeEventListener('resize', onChange);
    stopPhoneWarning();
  };
}
