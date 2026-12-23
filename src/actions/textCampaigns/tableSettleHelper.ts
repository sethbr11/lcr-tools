/**
 * Keeps the Text column steady while LCR redraws the member table (for example after a column
 * is shown from the Show menu). LCR can update the header before the rows, or briefly leave
 * cells empty; reading the table then would point the phone column at the wrong cells. While
 * that lasts, the Text column keeps what it showed, up to a short limit.
 */

import { Constants, Dom, Types } from './types';
import {
  ensureInjectedHeaderCell,
  ensureInjectedRowCell,
  getPageOwnedCells,
  renderTextCell,
} from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Measures the member table.
 *
 * @param contract - Verified table.
 * @param rows - Readable member rows.
 * @returns The table's shape.
 */
export function measureTable(
  contract: Types.PageContract,
  rows: Types.ScannedRow[]
): Types.TableShape {
  return {
    href: window.location.href,
    headerCells: getPageOwnedCells(contract.headerRow).length,
    bodyCells: rows.length > 0 ? getPageOwnedCells(rows[0].row).length : 0,
    phoneRows: rows.filter(({ info }) => info.phoneKey).length,
  };
}

/**
 * Tells whether the table looks mid-redraw compared with the last render on this page: no
 * readable rows, a header and rows that gained or lost different numbers of cells, or every
 * phone number gone at once. A last render without phone numbers has nothing worth keeping.
 *
 * @param previous - Shape at the last render, or null.
 * @param current - Shape now.
 * @returns True when the Text column should keep what it shows for now.
 */
export function isTableMidRedraw(
  previous: Types.TableShape | null,
  current: Types.TableShape
): boolean {
  if (!previous || previous.href !== current.href || previous.phoneRows === 0) return false;
  if (current.bodyCells === 0) return true;
  const headerChange = current.headerCells - previous.headerCells;
  const rowChange = current.bodyCells - previous.bodyCells;
  return headerChange !== rowChange || (current.phoneRows === 0 && previous.phoneRows > 0);
}

/**
 * Keeps the Text column as it is while LCR redraws, re-checking once the wait is over. New rows
 * get a loading cell rather than "No number".
 *
 * @param state - Session state.
 * @param contract - Table as read now.
 * @param rows - Member rows as read now.
 * @param recheck - Refresh to run when the wait is over.
 * @returns True while holding; false once the wait is over and the table should be read as is.
 */
export function holdTextColumn(
  state: Types.SessionState,
  contract: Types.PageContract,
  rows: Types.ScannedRow[],
  recheck: Types.RefreshCallback
): boolean {
  const now = Date.now();
  state.holdSince ??= now;
  const remaining = state.holdSince + Constants.CAMPAIGN_TABLE_SETTLE_MS - now;
  if (remaining <= 0) return false;
  if (state.holdTimer === null) {
    state.holdTimer = window.setTimeout(() => {
      state.holdTimer = null;
      recheck();
    }, remaining);
  }
  ensureInjectedHeaderCell(contract);
  for (const { row } of rows) {
    const cell = ensureInjectedRowCell(row);
    if (!cell.hasAttribute(Dom.TEXTING_STATE_ATTR)) {
      renderTextCell(cell, { kind: 'loading' }, { onText: () => {}, onUnmark: () => {} });
    }
  }
  return true;
}

/**
 * Ends any wait and remembers the table's shape for the next refresh.
 *
 * @param state - Session state.
 * @param shape - Shape of the table last rendered, or null to forget it.
 */
export function settleTableShape(state: Types.SessionState, shape: Types.TableShape | null): void {
  if (state.holdTimer !== null) window.clearTimeout(state.holdTimer);
  state.holdTimer = null;
  state.holdSince = null;
  state.settledShape = shape;
}
