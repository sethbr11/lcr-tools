/**
 * Renders the Text column for the current table and handles Text button clicks.
 */

import { buildTithingMessage } from './messageHelper';
import { decideRow } from './rowMatchHelper';
import { disableSession, ensureDataLoaded } from './sessionDataHelper';
import { getDefaultTithingTextSettings } from './settingsStorage';
import {
  findDeclarationTable,
  readRadioSignature,
  readRow,
  scanTableRows,
} from './tableContractHelper';
import { recordTexted, removeTexted } from './textedLogHelper';
import { Constants, Types } from './types';
import {
  clearLayoutSuspicion,
  deliverText,
  ensureInjectedHeaderCell,
  ensureInjectedRowCell,
  fitTextColumn,
  renderTextCell,
  reportLayoutChangeOnce,
  scheduleColumnRefresh,
  suspectLayoutChange,
} from './utils';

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
    suspectTableChange(state);
    return;
  }
  if (!lookup.contract) {
    clearLayoutSuspicion(state);
    return;
  }

  // Step 2: Wait for readable member rows; placeholder rows only start the grace period
  const scan = scanTableRows(lookup.contract);
  if (scan.rows.length === 0) {
    if (scan.candidates > 0) suspectTableChange(state);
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
  scheduleColumnRefresh(state, () => refreshSession(state));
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

  ensureInjectedHeaderCell(contract);
  for (const { row, info } of rows) {
    const decision = decideRow(info, matchData);
    renderTextCell(ensureInjectedRowCell(row), toCellView(decision, getTextedAt(state, decision)), {
      onText: (button) => {
        if (decision.kind !== 'text') return;
        if (!rowStillShows(row, contract, info)) return scheduleRefresh(state);
        handleTextClick(state, decision, button);
      },
      onUnmark: () => {
        if (decision.kind === 'text') handleUnmarkClick(state, decision);
      },
    });
  }
  fitTextColumn(contract);
  state.table = contract.table;
  state.radioSignature = readRadioSignature(contract.table);
}

/**
 * Builds the message, hands it to the messaging app or the copy popover, and marks the household
 * as texted.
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
  deliverText(button, {
    phoneDial: recipient.phoneDial,
    phoneDisplay: recipient.phoneDisplay,
    message: buildTithingMessage(recipient, settings, year),
    method: settings.textingMethod,
    popoverTitle: Constants.TITHING_POPOVER_TITLE,
  });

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

/** Re-reads a row before texting: same member, still undeclared (LCR may reuse rows). */
function rowStillShows(
  row: HTMLTableRowElement,
  contract: Types.TableContract,
  info: Types.RowInfo
): boolean {
  const current = readRow(row, contract);
  return (
    current?.nameText === info.nameText &&
    current.participantId === info.participantId &&
    !current.declared
  );
}

/** Starts the grace period for a changed-looking table; stops the action if it lasts. */
function suspectTableChange(state: Types.SessionState): void {
  suspectLayoutChange(
    state,
    () => refreshSession(state),
    () => {
      disableSession(state, 'layout');
      reportLayoutChangeOnce(state, Constants.TITHING_ACTION_NAME, Constants.TITHING_LAYOUT_REASON);
    }
  );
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

/** Converts a row decision into what its Text cell shows. */
function toCellView(decision: Types.RowDecision, textedAt: string | null): Types.CellView {
  if (decision.kind !== 'text') return decision;
  const { recipient } = decision;
  const signature = [
    decision.rowKey,
    recipient.uuid,
    recipient.phoneDial,
    recipient.firstName,
    recipient.lastName,
    recipient.gender,
  ].join(Constants.TEXTING_SIGNATURE_SEPARATOR);
  return { kind: 'text', signature, title: Constants.TITHING_BUTTON_TITLE, textedAt, note: '' };
}
