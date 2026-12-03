/**
 * Keeps an active session in sync with settings, texted marks, radio changes, and tab
 * visibility, and tears the session down.
 */

import { browser } from 'wxt/browser';
import { removeCopyPopover } from './buttonHelper';
import { removeInjectedColumn } from './columnInjectionHelper';
import { resetSessionData } from './sessionDataHelper';
import { normalizeTithingTextSettings } from './settingsStorage';
import { readRadioSignature } from './tableContractHelper';
import { loadTextedLog, pruneLog } from './textedLogHelper';
import { Constants, Dom, Types } from './types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Listens for settings and texted-mark changes from any tab or the popup, Full/Part/Non radio
 * changes (including ones LCR makes silently while loading), window resizes (to re-fit the
 * column), and the tab becoming visible again after a failed Directory request.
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
    if (areaName !== 'local' || !state.active) return;
    if (changes[Constants.TITHING_SETTINGS_KEY]) {
      void applySettingsChange(state, changes[Constants.TITHING_SETTINGS_KEY].newValue, onChange);
      return;
    }
    if (changes[Constants.TITHING_LOG_KEY] && state.settings?.resetMode === 'annual') {
      state.textedLog = pruneLog(changes[Constants.TITHING_LOG_KEY].newValue ?? {}, state.settings);
      onChange();
    }
  };

  const onVisibility = (): void => {
    if (document.visibilityState !== 'visible' || !state.contactsFailed || state.loading) return;
    resetSessionData(state);
    onChange();
  };

  const onRadioChange = (event: Event): void => {
    if (event.target instanceof Element && event.target.matches(Dom.TITHING_RADIO_SELECTOR)) {
      onChange();
    }
  };

  // LCR can tick radios as its data arrives without firing events or changing markup
  const pollTimer = window.setInterval(() => {
    if (!state.active || state.disabled || !state.table?.isConnected) return;
    const signature = readRadioSignature(state.table);
    if (signature === state.radioSignature) return;
    // Record it now so later polls don't keep pushing back the debounced refresh
    state.radioSignature = signature;
    onChange();
  }, Constants.TITHING_STATE_POLL_MS);

  const storageEvents = browser?.storage?.onChanged;
  storageEvents?.addListener(onStorage);
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('change', onRadioChange, true);
  window.addEventListener('resize', onChange);

  return () => {
    window.clearInterval(pollTimer);
    storageEvents?.removeListener(onStorage);
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('change', onRadioChange, true);
    window.removeEventListener('resize', onChange);
  };
}

/**
 * Stops the session and removes everything it added to the page.
 *
 * @param state - Session state.
 */
export function teardownSession(state: Types.SessionState): void {
  state.active = false;
  if (state.refreshTimer !== null) window.clearTimeout(state.refreshTimer);
  if (state.layoutTimer !== null) window.clearTimeout(state.layoutTimer);
  state.refreshTimer = null;
  state.layoutTimer = null;
  state.table = null;
  removeCopyPopover();
  removeInjectedColumn();
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Applies new settings: reloads marks, and reloads data if the unit number changed. */
async function applySettingsChange(
  state: Types.SessionState,
  rawValue: unknown,
  onChange: Types.RefreshCallback
): Promise<void> {
  const previous = state.settings;
  const settings = normalizeTithingTextSettings(rawValue);
  state.settings = settings;

  const unitChanged = previous?.unitNumber !== settings.unitNumber;
  if (unitChanged && (state.unit === null || state.unit.source === 'settings')) {
    state.unit = null;
    state.contacts = null;
    state.hashByUuid = new Map();
    resetSessionData(state);
  }
  if (previous?.resetMode !== 'pageLoad' || settings.resetMode !== 'pageLoad') {
    state.textedLog = await loadTextedLog(settings);
  }
  if (state.active) onChange();
}
