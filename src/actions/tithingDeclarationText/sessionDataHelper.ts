/**
 * Per-page session state and data loading: settings, unit, LCR declaration records, Church
 * Directory contacts, and texted marks. Member data stays in this content script's memory.
 */

import {
  buildDeclarationIndex,
  fetchDeclarationRecords,
  getDeclarationYear,
} from './declarationDataHelper';
import { removeCopyPopover } from './buttonHelper';
import { removeInjectedColumn } from './columnInjectionHelper';
import { buildContactIndex } from './rowMatchHelper';
import { getTithingTextSettings } from './settingsStorage';
import { hashLogKey, loadTextedLog } from './textedLogHelper';
import { Constants, Types } from './types';
import { resolveUnitContext } from './unitResolverHelper';
import { logTithingMessage, requestDirectoryContacts, showToast } from './utils';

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
    active: true,
    settings: null,
    unit: null,
    year: null,
    loadPromise: null,
    loading: false,
    declarations: null,
    contacts: null,
    contactsFailed: false,
    hashByUuid: new Map(),
    textedLog: {},
    disabled: null,
    warnings: new Set(),
    refreshTimer: null,
    table: null,
    radioSignature: '',
    layoutSuspectSince: null,
    layoutTimer: null,
  };
}

/**
 * Starts loading data for the page's declaration year unless it is already loaded or loading.
 *
 * @param state - Session state.
 * @param href - Current page URL (the year comes from its query string).
 * @param onLoaded - Called when loading finishes, to re-render.
 */
export function ensureDataLoaded(
  state: Types.SessionState,
  href: string,
  onLoaded: Types.RefreshCallback
): void {
  const year = getDeclarationYear(href);
  if (state.year === year && state.loadPromise) return;
  state.year = year;
  state.loading = true;
  state.loadPromise = loadSessionData(state, year)
    .catch(() => {
      // The error is not logged: it could quote response text containing member data
      state.loading = false;
      logTithingMessage(Constants.TITHING_LOAD_FAILED_LOG);
    })
    .finally(() => {
      if (state.active && state.year === year) onLoaded();
    });
}

/**
 * Clears loaded data so the next refresh loads everything again (used after a failed
 * Directory request or a settings change).
 *
 * @param state - Session state.
 */
export function resetSessionData(state: Types.SessionState): void {
  state.year = null;
  state.loadPromise = null;
  state.loading = false;
  state.declarations = null;
  state.contactsFailed = false;
  if (state.disabled === 'unit') state.disabled = null;
}

/**
 * Shows a warning toast once per page load.
 *
 * @param state - Session state.
 * @param message - Toast text.
 * @param onClick - Optional click handler.
 */
export function warnOnce(state: Types.SessionState, message: string, onClick?: () => void): void {
  if (state.warnings.has(message)) return;
  state.warnings.add(message);
  showToast(message, { type: 'warning', duration: Constants.TITHING_TOAST_DURATION_MS, onClick });
}

/**
 * Turns the action off for this page, removes the column, and warns once.
 *
 * @param state - Session state.
 * @param reason - Why it stopped.
 * @param message - Warning toast text.
 */
export function disableSession(
  state: Types.SessionState,
  reason: Types.DisabledReason,
  message: string
): void {
  state.disabled = reason;
  removeCopyPopover();
  removeInjectedColumn();
  warnOnce(state, message);
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Loads settings, unit, declarations, contacts, and texted marks for a year. */
async function loadSessionData(state: Types.SessionState, year: number): Promise<void> {
  // Step 1: Settings and unit (resolved once per page)
  state.settings = state.settings ?? (await getTithingTextSettings());
  if (!state.unit) state.unit = await resolveUnitContext(state.settings);
  if (!state.active) return;
  const unit = state.unit;
  if (!unit) {
    state.loading = false;
    disableSession(state, 'unit', Constants.TITHING_UNIT_TOAST);
    return;
  }
  logTithingMessage(`Unit found from ${unit.source}${unit.orgId === null ? ' (no org ID)' : ''}.`);

  // Step 2: Declarations for this year and contacts for the unit, in parallel
  const [records] = await Promise.all([
    fetchDeclarationRecords(unit, year),
    state.contacts ? Promise.resolve() : loadContacts(state, unit.unitNumber),
  ]);
  if (!state.active || state.year !== year) return;
  state.declarations = records ? buildDeclarationIndex(records) : null;
  logTithingMessage(records ? 'Matching by member ID.' : 'Matching by name only.');

  // Step 3: Texted marks for the current cycle
  state.textedLog = await loadTextedLog(state.settings);
  state.loading = false;
}

/** Requests Directory contacts, indexes them, and hashes their texted-log keys. */
async function loadContacts(state: Types.SessionState, unitNumber: string): Promise<void> {
  const response = await requestDirectoryContacts(unitNumber);
  if (!state.active) return;
  if (!response.ok) {
    state.contactsFailed = true;
    const message =
      response.reason === 'signedOut'
        ? Constants.TITHING_DIRECTORY_SIGNED_OUT_TOAST
        : Constants.TITHING_DIRECTORY_ERROR_TOAST;
    warnOnce(state, message, () => window.open(Constants.CHURCH_DIRECTORY_URL, '_blank'));
    logTithingMessage(`Church Directory unavailable (${response.reason}).`);
    return;
  }

  const hashes = await Promise.all(
    response.contacts.map(async (contact) => {
      const hash = await hashLogKey(unitNumber, contact.uuid);
      return [contact.uuid, hash] as const;
    })
  );
  state.hashByUuid = new Map(hashes);
  state.contacts = buildContactIndex(response.contacts);
  state.contactsFailed = false;
}
