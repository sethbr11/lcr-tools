/**
 * Renders the campaign panel and the Text column for the current page, and handles Text and ×
 * clicks.
 */

import { lookupMark, recordCampaignMark, removeCampaignMark } from './campaignMarksHelper';
import { buildCampaignMessage } from './campaignMessageHelper';
import { updateCampaignPanel } from './campaignPanelHelper';
import { findMemberTable, getPageKind, rowStillShows, scanMemberRows } from './pageContractHelper';
import {
  holdTextColumn,
  isTableMidRedraw,
  measureTable,
  settleTableShape,
} from './tableSettleHelper';
import {
  disableSession,
  ensureStoreLoaded,
  getActiveCampaign,
  getRowKeys,
  useCampaignMarks,
} from './sessionHelper';
import { Constants, Types } from './types';
import {
  clearLayoutSuspicion,
  deliverText,
  ensureInjectedHeaderCell,
  ensureInjectedRowCell,
  fitTextColumn,
  forgetTextCell,
  formatTextedDate,
  removeInjectedColumn,
  renderTextCell,
  reportLayoutChangeOnce,
  scheduleColumnRefresh,
  showToast,
  suspectLayoutChange,
} from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Loads campaigns, waits for the member table and its rows, and renders the panel and (while a
 * campaign is selected) the Text column. A Member Directory table that still looks changed
 * after the grace period stops the action for this page.
 *
 * @param state - Session state.
 */
export function refreshSession(state: Types.SessionState): void {
  if (!state.active || state.disabled) return;

  // Step 1: Saved campaigns (loaded once, then kept current by the storage listener)
  ensureStoreLoaded(state, () => scheduleRefresh(state));
  const store = state.store;
  if (!store) {
    updateCampaignPanel({ store, status: 'loading', counts: Constants.CAMPAIGN_EMPTY_COUNTS });
    return;
  }

  // Step 2: Wait for the member table (re-run by the page observer as LCR renders it)
  const kind = getPageKind(window.location.href);
  const lookup: Types.TableLookup = kind
    ? findMemberTable(kind)
    : { status: 'waiting', contract: null };
  if (lookup.status === 'layoutChanged') suspectTableChange(state);
  else if (!lookup.contract) clearLayoutSuspicion(state);
  if (!lookup.contract) return showWithoutColumn(state, store, lookup.status);

  // Step 3: While LCR redraws the table, keep the Text column as it is (up to a short limit)
  const scan = scanMemberRows(lookup.contract);
  const shape = measureTable(lookup.contract, scan.rows);
  if (
    isTableMidRedraw(state.settledShape, shape) &&
    holdTextColumn(state, lookup.contract, scan.rows, () => refreshSession(state))
  ) {
    return;
  }

  // Step 4: Wait for readable member rows; placeholder rows only start the grace period
  if (scan.rows.length === 0) {
    if (scan.candidates > 0 && kind === 'directory') suspectTableChange(state);
    else clearLayoutSuspicion(state);
    return showWithoutColumn(state, store, 'waiting');
  }
  clearLayoutSuspicion(state);

  // Step 5: The Text column shows only while a campaign is selected and rows can be hashed
  const campaign = getActiveCampaign(state);
  if (!campaign) return showWithoutColumn(state, store, 'ready');
  if (state.hashFailed) return showWithoutColumn(state, store, 'unsupported');
  const counts = renderColumn(state, campaign, lookup.contract, scan.rows);
  settleTableShape(state, shape);
  updateCampaignPanel({ store, status: 'ready', counts });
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
 * Builds the selected campaign's latest message, hands it to the messaging app or the copy
 * popover, and marks the member as texted. Does nothing if another campaign was selected since
 * the cell was rendered (its keys are salted per campaign), or if the row no longer shows the
 * same member; then the column is redrawn instead.
 *
 * @param state - Session state.
 * @param campaignId - Campaign selected when the cell was rendered.
 * @param row - The clicked row.
 * @param info - The row's facts when its cell was rendered.
 * @param keys - The row's hashed mark keys.
 * @param button - The clicked button.
 */
export function handleTextClick(
  state: Types.SessionState,
  campaignId: string,
  row: HTMLTableRowElement,
  info: Types.RowInfo,
  keys: Types.MarkKeys,
  button: HTMLButtonElement
): void {
  const campaign = getActiveCampaign(state);
  if (campaign?.id !== campaignId) return;
  if (!rowStillShows(row, info)) return scheduleRefresh(state);
  deliverText(button, {
    phoneDial: info.phoneDial,
    phoneDisplay: info.phoneDisplay,
    message: buildCampaignMessage(campaign, info),
    method: state.store?.textingMethod ?? Constants.TEXTING_DEFAULT_TEXTING_METHOD,
    popoverTitle: Constants.CAMPAIGN_POPOVER_TITLE,
  });
  applyMarks(state, campaign.id, recordCampaignMark(campaign.id, keys));
}

/**
 * Removes the clicked row's texted mark, so its button reads "Text" again.
 *
 * @param state - Session state.
 * @param campaignId - Campaign selected when the cell was rendered.
 * @param keys - The row's hashed mark keys.
 * @param cell - The row's Text cell, redrawn if the change cannot be saved.
 */
export function handleUnmarkClick(
  state: Types.SessionState,
  campaignId: string,
  keys: Types.MarkKeys,
  cell: HTMLTableCellElement
): void {
  if (state.store?.activeId !== campaignId) return;
  applyMarks(state, campaignId, removeCampaignMark(campaignId, keys), cell);
}

/**
 * Uses a campaign's updated marks if that campaign is still selected, and re-renders. When the
 * marks could not be saved, shows an error and redraws the clicked cell as it was.
 *
 * @param state - Session state.
 * @param campaignId - Campaign the marks belong to.
 * @param update - Pending marks update, resolving to null when it was not saved.
 * @param cell - The clicked row's Text cell, if a button in it was disabled while saving.
 */
export function applyMarks(
  state: Types.SessionState,
  campaignId: string,
  update: Promise<Types.PhoneMarks | null>,
  cell: HTMLTableCellElement | null = null
): void {
  void update.then((marks) => {
    if (!marks) {
      showToast(Constants.CAMPAIGN_MARK_SAVE_FAILED, { type: 'error' });
      if (cell) forgetTextCell(cell);
    } else if (state.active && state.store?.activeId === campaignId) {
      useCampaignMarks(state, campaignId, marks);
    }
    scheduleRefresh(state);
  });
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Adds the header and a Text cell to every member row, sizes the column, and counts rows. */
function renderColumn(
  state: Types.SessionState,
  campaign: Types.Campaign,
  contract: Types.PageContract,
  rows: Types.ScannedRow[]
): Types.TextedCounts {
  const counts: Types.TextedCounts = { ...Constants.CAMPAIGN_EMPTY_COUNTS };
  const keysFor = getRowKeys(state, campaign, rows, () => scheduleRefresh(state));
  ensureInjectedHeaderCell(contract);
  for (const { row, info } of rows) {
    const keys = keysFor(info);
    const marksReady = state.marksCampaignId === campaign.id;
    const lookup = keys && marksReady ? lookupMark(state.marks, keys) : null;
    if (!info.phoneKey) counts.missing++;
    else counts.total++;
    if (lookup?.textedAt) counts.texted++;
    const cell = ensureInjectedRowCell(row);
    renderTextCell(cell, toCellView(campaign, info, lookup), {
      onText: (button) => {
        if (keys) handleTextClick(state, campaign.id, row, info, keys, button);
      },
      onUnmark: () => {
        if (keys) handleUnmarkClick(state, campaign.id, keys, cell);
      },
    });
  }
  fitTextColumn(contract);
  return counts;
}

/** Converts a row into what its Text cell shows. */
function toCellView(
  campaign: Types.Campaign,
  info: Types.RowInfo,
  lookup: Types.MarkLookup | null
): Types.CellView {
  if (!info.phoneKey) return { kind: 'unavailable', reason: Constants.CAMPAIGN_NO_PHONE_REASON };
  if (!lookup) return { kind: 'loading' };
  const numberNote =
    !lookup.textedAt && lookup.numberTextedAt
      ? `${Constants.CAMPAIGN_NUMBER_TEXTED_PREFIX}${formatTextedDate(lookup.numberTextedAt)}`
      : '';
  const signature = [
    campaign.id,
    info.phoneKey,
    info.phoneDisplay,
    info.personKey,
    info.firstName,
    info.lastName,
    info.gender,
  ].join(Constants.CAMPAIGN_KEY_SEPARATOR);
  return {
    kind: 'text',
    signature,
    title: Constants.CAMPAIGN_BUTTON_TITLE,
    textedAt: lookup.textedAt,
    note: numberNote,
  };
}

/** Removes the Text column and shows the panel status that fits the page. */
function showWithoutColumn(
  state: Types.SessionState,
  store: Types.CampaignStore,
  tableStatus: Types.HiddenColumnReason
): void {
  removeInjectedColumn();
  // Keep the last shape: when Phone Number comes back header-first, the rows are held as loading
  settleTableShape(state, state.settledShape);
  if (state.disabled) return;
  updateCampaignPanel({
    store,
    status: decidePanelStatus(store, tableStatus),
    counts: Constants.CAMPAIGN_EMPTY_COUNTS,
  });
}

/** Picks the most useful status: a missing or hidden phone column first, then campaign setup. */
function decidePanelStatus(
  store: Types.CampaignStore,
  tableStatus: Types.HiddenColumnReason
): Types.PanelStatus {
  if (tableStatus === 'missingPhone' || tableStatus === 'phoneHidden') return tableStatus;
  if (tableStatus === 'unsupported') return tableStatus;
  if (store.campaigns.length === 0) return 'noCampaigns';
  if (!store.activeId) return 'choose';
  return 'waiting';
}

/** Starts the grace period for a changed-looking table; stops the action if it lasts. */
function suspectTableChange(state: Types.SessionState): void {
  suspectLayoutChange(
    state,
    () => refreshSession(state),
    () => {
      disableSession(state);
      reportLayoutChangeOnce(
        state,
        Constants.CAMPAIGN_ACTION_NAME,
        Constants.CAMPAIGN_LAYOUT_REASON
      );
    }
  );
}
