/**
 * Keeps an active session in sync with campaigns and texted marks changed in any tab, and
 * re-fits the Text column when the window resizes.
 */

import { browser } from 'wxt/browser';
import { pickCampaignMarks } from './campaignMarksHelper';
import { normalizeCampaignStore } from './campaignStorage';
import { applyStore } from './sessionHelper';
import { Constants, Types } from './types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Listens for campaign and texted-mark changes from any tab, and window resizes.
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
    state.marks = pickCampaignMarks(marksChange.newValue, activeId);
    onChange();
  };

  const storageEvents = browser?.storage?.onChanged;
  storageEvents?.addListener(onStorage);
  window.addEventListener('resize', onChange);

  return () => {
    storageEvents?.removeListener(onStorage);
    window.removeEventListener('resize', onChange);
  };
}
