/**
 * Adds, sizes, and removes an injected Text column. Tables are rendered by React, so this only
 * appends tagged nodes at the end of rows and never moves or edits the page's own nodes. The
 * column gets the width its widest label needs; when that would squeeze it or push the table past
 * its container, the name column gives up the difference (never below a readable minimum).
 */

import { Constants, Dom, Types } from '../types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Makes sure the table has the Text header cell (and col) as its last column.
 *
 * @param target - Table receiving the column.
 */
export function ensureInjectedHeaderCell(target: Types.TextColumnTable): void {
  let header = findOwnCell(target.headerRow);
  if (!header) {
    header = document.createElement('th');
    header.scope = 'col';
    header.setAttribute(Dom.TEXTING_COLUMN_ATTR, '');
    header.textContent = Constants.TEXTING_COLUMN_HEADER;
    Object.assign(header.style, Dom.TEXTING_HEADER_STYLE);
  }
  if (target.headerRow.lastElementChild !== header) target.headerRow.appendChild(header);

  const colgroup = target.table.querySelector(Dom.TEXTING_COLGROUP_SELECTOR);
  if (!colgroup) return;
  let col = colgroup.querySelector(`[${Dom.TEXTING_COLUMN_ATTR}]`);
  if (!col) {
    col = document.createElement('col');
    col.setAttribute(Dom.TEXTING_COLUMN_ATTR, '');
  }
  if (colgroup.lastElementChild !== col) colgroup.appendChild(col);
}

/**
 * Returns the row's Text cell, adding it as the last cell when missing.
 *
 * @param row - Body row.
 * @returns The Text cell.
 */
export function ensureInjectedRowCell(row: HTMLTableRowElement): HTMLTableCellElement {
  let cell = findOwnCell(row);
  if (!cell) {
    cell = document.createElement('td');
    cell.setAttribute(Dom.TEXTING_COLUMN_ATTR, '');
    Object.assign(cell.style, Dom.TEXTING_CELL_STYLE);
  }
  if (row.lastElementChild !== cell) row.appendChild(cell);
  return cell;
}

/**
 * Returns a row's cells, leaving out the injected Text cell.
 *
 * @param row - Header or body row.
 * @returns Page-owned cells.
 */
export function getPageOwnedCells(row: HTMLTableRowElement): HTMLTableCellElement[] {
  return Array.from(row.cells).filter((cell) => !cell.hasAttribute(Dom.TEXTING_COLUMN_ATTR));
}

/**
 * Returns every body row of a table.
 *
 * @param table - Table to read.
 * @returns Body rows in page order.
 */
export function getBodyRows(table: HTMLTableElement): HTMLTableRowElement[] {
  return Array.from(table.tBodies).flatMap((body) => Array.from(body.rows));
}

/**
 * Returns a body row's page-owned cells when the row is shaped like a data row: it reaches the
 * columns being read and has no cell spanning columns (loading and "no results" rows do).
 *
 * @param row - Body row.
 * @param minCells - Number of page-owned cells a data row must have.
 * @returns The row's page-owned cells, or null for rows that are not data rows.
 */
export function readDataRowCells(
  row: HTMLTableRowElement,
  minCells: number
): HTMLTableCellElement[] | null {
  const cells = getPageOwnedCells(row);
  if (cells.length < minCells || cells.some((cell) => cell.colSpan > 1)) return null;
  return cells;
}

/**
 * Removes every injected Text column node and restores the name column's width.
 *
 * @param root - Element or document to clean.
 */
export function removeInjectedColumn(root: ParentNode = document): void {
  root.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`).forEach((node) => node.remove());
  restoreColumnWidths(root);
}

/**
 * Watches the page for changes texting features did not make (React re-renders, filters, page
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
    }, Constants.TEXTING_RENDER_DEBOUNCE_MS);
  });
  observer.observe(target, { childList: true, subtree: true, characterData: true });
  return () => {
    observer.disconnect();
    if (timer !== null) window.clearTimeout(timer);
  };
}

/**
 * Sizes the Text column and narrows the name column if the table has no room for it.
 * Restoring and re-measuring happen in one task, so nothing flickers between them.
 *
 * @param target - Table that already has the Text column.
 */
export function fitTextColumn(target: Types.TextColumnTable): void {
  const header = target.headerRow.querySelector<HTMLTableCellElement>(
    `th[${Dom.TEXTING_COLUMN_ATTR}]`
  );
  if (!header) return;

  restoreColumnWidths(target.table);
  const needed = measureNeededWidth(target.table, header);
  setOwnWidth(target.table, header, needed);

  const squeezed = needed - header.getBoundingClientRect().width;
  const deficit = Math.max(squeezed, measureOverflow(target.table));
  if (deficit < Dom.TEXTING_WIDTH_TOLERANCE_PX) return;
  narrowNameColumn(target, deficit);
}

/**
 * Gives page columns back the widths they had before the name column was narrowed.
 *
 * @param root - Element or document to restore.
 */
export function restoreColumnWidths(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>(`[${Dom.TEXTING_WIDTH_ATTR}]`).forEach((element) => {
    element.style.width = element.getAttribute(Dom.TEXTING_WIDTH_ATTR) || '';
    element.removeAttribute(Dom.TEXTING_WIDTH_ATTR);
  });
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Returns the row's own Text cell, or null. */
function findOwnCell(row: HTMLTableRowElement): HTMLTableCellElement | null {
  return Array.from(row.cells).find((cell) => cell.hasAttribute(Dom.TEXTING_COLUMN_ATTR)) || null;
}

/** Returns true when a node is, or sits inside, something a texting feature added. */
function isOwnNode(node: Node): boolean {
  const element = node instanceof Element ? node : node.parentElement;
  if (!element) return false;
  return !!element.closest(Dom.TEXTING_OWN_NODE_SELECTOR);
}

/** Returns true when a mutation only touched nodes texting features own. */
function isOwnMutation(record: MutationRecord): boolean {
  if (isOwnNode(record.target)) return true;
  if (record.type !== 'childList') return false;
  const changed = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
  return changed.length > 0 && changed.every(isOwnNode);
}

/** Returns the width the Text column needs for its widest label, padding included. */
function measureNeededWidth(table: HTMLTableElement, header: HTMLTableCellElement): number {
  let widest = 0;
  table.querySelectorAll<HTMLElement>(`[${Dom.TEXTING_COLUMN_ATTR}]`).forEach((cell) => {
    const content = cell.firstElementChild;
    const contentWidth = content ? content.getBoundingClientRect().width : 0;
    widest = Math.max(widest, contentWidth + horizontalPadding(cell));
  });
  widest = Math.max(widest, header.scrollWidth);
  return Math.ceil(Math.max(Dom.TEXTING_COLUMN_MIN_WIDTH_PX, widest));
}

/** Returns a cell's left plus right padding in pixels. */
function horizontalPadding(cell: HTMLElement): number {
  const style = window.getComputedStyle(cell);
  return (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
}

/** Applies the Text column width to its col and header cell. */
function setOwnWidth(table: HTMLTableElement, header: HTMLTableCellElement, width: number): void {
  const px = `${width}px`;
  header.style.width = px;
  header.style.minWidth = px;
  const col = table.querySelector<HTMLElement>(`col[${Dom.TEXTING_COLUMN_ATTR}]`);
  if (col) col.style.width = px;
}

/** Returns how far the table extends past its container, in pixels. */
function measureOverflow(table: HTMLTableElement): number {
  const container = table.parentElement;
  if (!container || container.clientWidth <= 0) return 0;
  return table.getBoundingClientRect().width - container.clientWidth;
}

/** Narrows the name column by the deficit, down to the minimum, remembering original widths. */
function narrowNameColumn(target: Types.TextColumnTable, deficit: number): void {
  const nameHeader = getPageOwnedCells(target.headerRow)[target.nameIndex];
  if (!nameHeader) return;
  const current = nameHeader.getBoundingClientRect().width;
  const width = Math.floor(Math.max(Dom.TEXTING_NAME_MIN_WIDTH_PX, current - deficit));
  if (current - width < Dom.TEXTING_WIDTH_TOLERANCE_PX) return;

  const pageCols = Array.from(
    target.table.querySelectorAll<HTMLElement>(`${Dom.TEXTING_COLGROUP_SELECTOR} > col`)
  ).filter((col) => !col.hasAttribute(Dom.TEXTING_COLUMN_ATTR));
  const elements = [nameHeader, pageCols[target.nameIndex]].filter(
    (element): element is HTMLElement => !!element
  );
  for (const element of elements) {
    element.setAttribute(Dom.TEXTING_WIDTH_ATTR, element.style.width);
    element.style.width = `${width}px`;
  }
}
