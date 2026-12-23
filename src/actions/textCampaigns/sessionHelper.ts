/**
 * Per-page session state: saved campaigns, the selected campaign's marks, and hashed row keys.
 * Member names and numbers stay in this content script's memory.
 */

import { hashMarkKeys, loadCampaignMarks } from './campaignMarksHelper';
import { removeCampaignPanel } from './campaignPanelHelper';
import { loadCampaignStore } from './campaignStorage';
import { settleTableShape } from './tableSettleHelper';
import { Constants, Dom, Types } from './types';
import {
  closeModal,
  createColumnSessionCore,
  logDiagnostic,
  removeCopyPopover,
  removeInjectedColumn,
  stopColumnSession,
} from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Creates empty state for one run of the action.
 *
 * @returns Fresh session state.
 */
export function createSessionState(): Types.SessionState {
  return {
    ...createColumnSessionCore(),
    store: null,
    storeLoading: false,
    marks: {},
    keyCache: new Map(),
    hashing: false,
    disabled: false,
    settledShape: null,
    holdSince: null,
    holdTimer: null,
    marksCampaignId: null,
    hashFailed: false,
    stopListening: null,
  };
}

/**
 * Starts loading the saved campaigns (and the selected campaign's marks) once per page.
 *
 * @param state - Session state.
 * @param onLoaded - Called when loading finishes, to re-render.
 */
export function ensureStoreLoaded(
  state: Types.SessionState,
  onLoaded: Types.RefreshCallback
): void {
  if (state.store || state.storeLoading) return;
  state.storeLoading = true;
  // A campaign change from another tab may arrive first; it is newer than this read
  void loadCampaignStore()
    .then((store) => (state.store ? undefined : applyStore(state, store)))
    .finally(() => {
      state.storeLoading = false;
      if (state.active) onLoaded();
    });
}

/**
 * Uses newly saved campaigns. When the selected campaign changed, its marks are loaded (rows show
 * as loading until then) and the hashed row keys of the previous campaign are dropped.
 *
 * @param state - Session state.
 * @param store - Saved campaigns.
 */
export async function applyStore(
  state: Types.SessionState,
  store: Types.CampaignStore
): Promise<void> {
  const previousId = state.store?.activeId ?? null;
  state.store = store;
  if (store.activeId === previousId) return;
  state.marks = {};
  state.marksCampaignId = null;
  state.keyCache.clear();
  const { activeId } = store;
  if (!activeId) return;
  const marks = await loadCampaignMarks(activeId);
  if (state.active && state.store?.activeId === activeId) useCampaignMarks(state, activeId, marks);
}

/**
 * Keeps a campaign's latest marks as the ones rows are checked against.
 *
 * @param state - Session state.
 * @param campaignId - Campaign the marks belong to.
 * @param marks - That campaign's marks.
 */
export function useCampaignMarks(
  state: Types.SessionState,
  campaignId: string,
  marks: Types.PhoneMarks
): void {
  state.marks = marks;
  state.marksCampaignId = campaignId;
}

/**
 * Returns the selected campaign.
 *
 * @param state - Session state.
 * @returns The selected campaign, or null.
 */
export function getActiveCampaign(state: Types.SessionState): Types.Campaign | null {
  const store = state.store;
  return store?.campaigns.find((campaign) => campaign.id === store.activeId) ?? null;
}

/**
 * Returns a row's hashed mark keys for a campaign, hashing any rows not seen yet in the
 * background (onHashed re-renders once they are ready).
 *
 * @param state - Session state.
 * @param campaign - Selected campaign.
 * @param rows - Member rows on the page.
 * @param onHashed - Called after new keys are hashed.
 * @returns Lookup from a row's facts to its keys (undefined while hashing).
 */
export function getRowKeys(
  state: Types.SessionState,
  campaign: Types.Campaign,
  rows: Types.ScannedRow[],
  onHashed: Types.RefreshCallback
): Types.RowKeyLookup {
  const cacheKey = (info: Types.RowInfo): string =>
    [campaign.id, info.phoneKey, info.personKey].join(Constants.CAMPAIGN_KEY_SEPARATOR);
  const missing = rows.filter(({ info }) => info.phoneKey && !state.keyCache.has(cacheKey(info)));
  if (missing.length > 0 && !state.hashing && !state.hashFailed) {
    state.hashing = true;
    void Promise.all(
      missing.map(async ({ info }) => {
        const keys = await hashMarkKeys(campaign.salt, info.phoneKey, info.personKey);
        state.keyCache.set(cacheKey(info), keys);
      })
    )
      .catch(() => {
        state.hashFailed = true;
        logDiagnostic(Constants.CAMPAIGN_LOG_PREFIX, Constants.CAMPAIGN_HASH_FAILED_LOG);
      })
      .finally(() => {
        state.hashing = false;
        if (state.active) onHashed();
      });
  }
  return (info) => (info.phoneKey ? state.keyCache.get(cacheKey(info)) : undefined);
}

/**
 * Turns the action off for this page: stops every listener and timer and removes everything it
 * added. The caller tells the user why.
 *
 * @param state - Session state.
 */
export function disableSession(state: Types.SessionState): void {
  state.disabled = true;
  teardownSession(state);
}

/**
 * Stops the session's listeners and timers and removes everything it added to the page.
 *
 * @param state - Session state.
 */
export function teardownSession(state: Types.SessionState): void {
  state.stopListening?.();
  state.stopListening = null;
  stopColumnSession(state);
  settleTableShape(state, null);
  removeAddedUi();
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Removes the Text column, panel, copy popover, and editor. */
function removeAddedUi(): void {
  removeCopyPopover();
  removeInjectedColumn();
  removeCampaignPanel();
  closeModal(Dom.CAMPAIGN_EDITOR_ID);
}
