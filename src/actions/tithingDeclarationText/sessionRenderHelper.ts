/**
 * Renders the Text column for the current table and handles Text button clicks.
 */

import { renderRowCell, showCopyPopover } from './buttonHelper';
import { ensureHeaderCell, ensureRowCell } from './columnInjectionHelper';
import { fitTextColumn } from './columnWidthHelper';
import {
  buildMessageContext,
  buildSmsUrl,
  copyToClipboard,
  openSmsLink,
  renderMessage,
  resolveTextingMethod,
} from './messageHelper';
import { decideRow } from './rowMatchHelper';
import { disableSession, ensureDataLoaded } from './sessionDataHelper';
import { getDefaultTithingTextSettings } from './settingsStorage';
import { findDeclarationTable, readRadioSignature, scanTableRows } from './tableContractHelper';
import { recordTexted, removeTexted } from './textedLogHelper';
import { Constants, Types } from './types';
import { showToast } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Waits for the declaration table and its member rows, starts loading data, and renders the
 * Text column. LCR shows the page first and fills the table in later (header, then placeholder
 * rows, then members), so nothing is added until member rows can be read. A table that still
 * looks changed after the grace period stops the action for this page.
 *
 * @param state - Session state.
 */
export function refreshSession(state: Types.SessionState): void {
  if (!state.active || state.disabled) return;

  // Step 1: Wait for the table (re-run by the page observer as LCR renders it)
  const lookup = findDeclarationTable();
  if (lookup.layoutChanged) {
    suspectLayoutChange(state);
    return;
  }
  if (!lookup.contract) {
    clearLayoutSuspicion(state);
    return;
  }

  // Step 2: Wait for readable member rows; placeholder rows only start the grace period
  const scan = scanTableRows(lookup.contract);
  if (scan.rows.length === 0) {
    if (scan.candidates > 0) suspectLayoutChange(state);
    else clearLayoutSuspicion(state);
    return;
  }
  clearLayoutSuspicion(state);

  // Step 3: The page has loaded its own data by now, so load ours and render the column
  ensureDataLoaded(state, window.location.href, () => scheduleRefresh(state));
  if (state.disabled) return;
  renderTable(state, lookup.contract, scan.rows);
}

/**
 * Runs refreshSession after changes settle.
 *
 * @param state - Session state.
 */
export function scheduleRefresh(state: Types.SessionState): void {
  if (!state.active) return;
  if (state.refreshTimer !== null) window.clearTimeout(state.refreshTimer);
  state.refreshTimer = window.setTimeout(() => {
    state.refreshTimer = null;
    refreshSession(state);
  }, Constants.TITHING_RENDER_DEBOUNCE_MS);
}

/**
 * Adds the header and a Text cell to every member row, then sizes the column.
 *
 * @param state - Session state.
 * @param contract - Verified table.
 * @param rows - Readable member rows.
 */
export function renderTable(
  state: Types.SessionState,
  contract: Types.TableContract,
  rows: Types.ScannedRow[]
): void {
  const matchData: Types.MatchData = {
    loading: state.loading,
    declarations: state.declarations,
    contacts: state.contacts,
  };

  ensureHeaderCell(contract);
  for (const { row, info } of rows) {
    const decision = decideRow(info, matchData);
    renderRowCell(ensureRowCell(row), decision, getTextedAt(state, decision), {
      onText: (text, button) => handleTextClick(state, text, button),
      onUnmark: (text) => handleUnmarkClick(state, text),
    });
  }
  fitTextColumn(contract);
  state.table = contract.table;
  state.radioSignature = readRadioSignature(contract.table);
}

/**
 * Builds the message, then opens the messaging app (copying the message too) or shows the
 * copy popover, and marks the household as texted.
 *
 * @param state - Session state.
 * @param decision - The clicked row's decision.
 * @param button - The clicked button.
 */
export function handleTextClick(
  state: Types.SessionState,
  decision: Types.TextDecision,
  button: HTMLButtonElement
): void {
  const settings = state.settings ?? getDefaultTithingTextSettings();
  const year = state.year ?? new Date().getFullYear();
  const { recipient } = decision;
  const message = renderMessage(settings.template, buildMessageContext(recipient, settings, year));

  if (resolveTextingMethod(settings.textingMethod) === 'sms') {
    // Start the copy and open the link inside the click so the browser allows both
    const copied = copyToClipboard(message);
    openSmsLink(buildSmsUrl(recipient.phoneDial, message));
    void copied.then((ok) =>
      showToast(ok ? Constants.TITHING_SENT_TOAST : Constants.TITHING_SENT_NO_COPY_TOAST, {
        type: 'success',
        duration: Constants.TITHING_TOAST_DURATION_MS,
      })
    );
  } else {
    showCopyPopover(button, recipient.phoneDisplay, message);
  }

  const key = state.hashByUuid.get(decision.rowKey);
  if (key) applyTextedLog(state, recordTexted(state.textedLog, key, settings));
}

/**
 * Removes the texted mark of the clicked row's household, so its button reads "Text" again.
 *
 * @param state - Session state.
 * @param decision - The clicked row's decision.
 */
export function handleUnmarkClick(state: Types.SessionState, decision: Types.TextDecision): void {
  const key = state.hashByUuid.get(decision.rowKey);
  if (!key) return;
  const settings = state.settings ?? getDefaultTithingTextSettings();
  applyTextedLog(state, removeTexted(state.textedLog, key, settings));
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Starts (or ends) the grace period for a table that looks changed while LCR may still be loading it. */
function suspectLayoutChange(state: Types.SessionState): void {
  const now = Date.now();
  state.layoutSuspectSince ??= now;
  const elapsed = now - state.layoutSuspectSince;
  if (elapsed >= Constants.TITHING_LAYOUT_GRACE_MS) {
    clearLayoutSuspicion(state);
    disableSession(state, 'layout', Constants.TITHING_LAYOUT_TOAST);
    return;
  }
  if (state.layoutTimer !== null) return;
  state.layoutTimer = window.setTimeout(
    () => {
      state.layoutTimer = null;
      refreshSession(state);
    },
    Constants.TITHING_LAYOUT_GRACE_MS - elapsed + Constants.TITHING_RENDER_DEBOUNCE_MS
  );
}

/** Ends the grace period because the table looks normal again (or is gone). */
function clearLayoutSuspicion(state: Types.SessionState): void {
  state.layoutSuspectSince = null;
  if (state.layoutTimer !== null) window.clearTimeout(state.layoutTimer);
  state.layoutTimer = null;
}

/** Keeps the saved texted marks and re-renders the column with them. */
function applyTextedLog(state: Types.SessionState, update: Promise<Types.TextedLog>): void {
  void update.then((log) => {
    if (!state.active) return;
    state.textedLog = log;
    scheduleRefresh(state);
  });
}

/** Returns when the decision's household was texted this cycle, or null. */
function getTextedAt(state: Types.SessionState, decision: Types.RowDecision): string | null {
  if (decision.kind !== 'text') return null;
  const key = state.hashByUuid.get(decision.rowKey);
  return key ? state.textedLog[key] || null : null;
}
