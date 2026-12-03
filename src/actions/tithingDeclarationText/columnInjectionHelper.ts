/**
 * Adds and removes the Text column. The table is rendered by React, so this only appends
 * tagged nodes at the end of rows and never moves or edits the page's own nodes.
 */

import { restoreColumnWidths } from './columnWidthHelper';
import { Constants, Dom, Types } from './types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Makes sure the table has the Text header cell (and column) as its last column.
 *
 * @param contract - Verified table.
 */
export function ensureHeaderCell(contract: Types.TableContract): void {
  let header = findOwnCell(contract.headerRow);
  if (!header) {
    header = document.createElement('th');
    header.scope = 'col';
    header.setAttribute(Dom.TITHING_CELL_ATTR, '');
    header.textContent = Constants.TITHING_COLUMN_HEADER;
    Object.assign(header.style, Dom.TITHING_HEADER_STYLE);
  }
  if (contract.headerRow.lastElementChild !== header) contract.headerRow.appendChild(header);

  const colgroup = contract.table.querySelector(Dom.TITHING_COLGROUP_SELECTOR);
  if (!colgroup) return;
  let col = colgroup.querySelector(`[${Dom.TITHING_CELL_ATTR}]`);
  if (!col) {
    col = document.createElement('col');
    col.setAttribute(Dom.TITHING_CELL_ATTR, '');
  }
  if (colgroup.lastElementChild !== col) colgroup.appendChild(col);
}

/**
 * Returns the row's Text cell, adding it as the last cell when missing.
 *
 * @param row - Body row.
 * @returns The Text cell.
 */
export function ensureRowCell(row: HTMLTableRowElement): HTMLTableCellElement {
  let cell = findOwnCell(row);
  if (!cell) {
    cell = document.createElement('td');
    cell.setAttribute(Dom.TITHING_CELL_ATTR, '');
    Object.assign(cell.style, Dom.TITHING_CELL_STYLE);
  }
  if (row.lastElementChild !== cell) row.appendChild(cell);
  return cell;
}

/**
 * Removes every node this action added to the page and restores the name column's width.
 *
 * @param root - Element or document to clean.
 */
export function removeInjectedColumn(root: ParentNode = document): void {
  root.querySelectorAll(`[${Dom.TITHING_CELL_ATTR}]`).forEach((node) => node.remove());
  restoreColumnWidths(root);
}

/**
 * Watches the page for changes the action did not make (React re-renders, filters, year
 * switches) and calls back after they settle.
 *
 * @param onChange - Callback run after page changes.
 * @param target - Node to observe.
 * @returns Function that stops observing.
 */
export function observePageMutations(
  onChange: Types.RefreshCallback,
  target: Node = document.body
): Types.CleanupFn {
  let timer: number | null = null;
  const observer = new MutationObserver((records) => {
    if (records.every(isOwnMutation)) return;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      onChange();
    }, Constants.TITHING_RENDER_DEBOUNCE_MS);
  });
  observer.observe(target, { childList: true, subtree: true, characterData: true });
  return () => {
    observer.disconnect();
    if (timer !== null) window.clearTimeout(timer);
  };
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Returns the row's own Text cell, or null. */
function findOwnCell(row: HTMLTableRowElement): HTMLTableCellElement | null {
  return Array.from(row.cells).find((cell) => cell.hasAttribute(Dom.TITHING_CELL_ATTR)) || null;
}

/** Returns true when a node is, or sits inside, something this action added. */
function isOwnNode(node: Node): boolean {
  const element = node instanceof Element ? node : node.parentElement;
  if (!element) return false;
  return !!element.closest(`[${Dom.TITHING_CELL_ATTR}], #${Dom.TITHING_POPOVER_ID}`);
}

/** Returns true when a mutation only touched nodes this action owns. */
function isOwnMutation(record: MutationRecord): boolean {
  if (isOwnNode(record.target)) return true;
  if (record.type !== 'childList') return false;
  const changed = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
  return changed.length > 0 && changed.every(isOwnNode);
}
