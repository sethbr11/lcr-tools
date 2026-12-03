/**
 * Makes room for the Text column. The column gets the width its widest label needs, and when
 * that would squeeze it or push the table past its container, the name column gives up the
 * difference (never below a readable minimum). Page columns get their original widths back on
 * every pass and on teardown.
 */

import { getPageCells } from './tableContractHelper';
import { Dom, Types } from './types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Sizes the Text column and narrows the name column if the table has no room for it.
 * Restoring and re-measuring happen in one task, so nothing flickers between them.
 *
 * @param contract - Verified table that already has the Text column.
 */
export function fitTextColumn(contract: Types.TableContract): void {
  const header = contract.headerRow.querySelector<HTMLTableCellElement>(
    `th[${Dom.TITHING_CELL_ATTR}]`
  );
  if (!header) return;

  restoreColumnWidths(contract.table);
  const needed = measureNeededWidth(contract.table, header);
  setOwnWidth(contract.table, header, needed);

  const squeezed = needed - header.getBoundingClientRect().width;
  const deficit = Math.max(squeezed, measureOverflow(contract.table));
  if (deficit < Dom.TITHING_WIDTH_TOLERANCE_PX) return;
  narrowNameColumn(contract, deficit);
}

/**
 * Gives page columns back the widths they had before the name column was narrowed.
 *
 * @param root - Element or document to restore.
 */
export function restoreColumnWidths(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>(`[${Dom.TITHING_WIDTH_ATTR}]`).forEach((element) => {
    element.style.width = element.getAttribute(Dom.TITHING_WIDTH_ATTR) || '';
    element.removeAttribute(Dom.TITHING_WIDTH_ATTR);
  });
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Returns the width the Text column needs for its widest label, padding included. */
function measureNeededWidth(table: HTMLTableElement, header: HTMLTableCellElement): number {
  let widest = 0;
  table.querySelectorAll<HTMLTableCellElement>(`[${Dom.TITHING_CELL_ATTR}]`).forEach((cell) => {
    const content = cell.firstElementChild;
    const contentWidth = content ? content.getBoundingClientRect().width : 0;
    widest = Math.max(widest, contentWidth + horizontalPadding(cell));
  });
  widest = Math.max(widest, header.scrollWidth);
  return Math.ceil(Math.max(Dom.TITHING_COLUMN_MIN_WIDTH_PX, widest));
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
  const col = table.querySelector<HTMLElement>(`col[${Dom.TITHING_CELL_ATTR}]`);
  if (col) col.style.width = px;
}

/** Returns how far the table extends past its container, in pixels. */
function measureOverflow(table: HTMLTableElement): number {
  const container = table.parentElement;
  if (!container || container.clientWidth <= 0) return 0;
  return table.getBoundingClientRect().width - container.clientWidth;
}

/** Narrows the name column by the deficit, down to the minimum, remembering original widths. */
function narrowNameColumn(contract: Types.TableContract, deficit: number): void {
  const nameHeader = getPageCells(contract.headerRow)[contract.nameIndex];
  if (!nameHeader) return;
  const current = nameHeader.getBoundingClientRect().width;
  const target = Math.floor(Math.max(Dom.TITHING_NAME_MIN_WIDTH_PX, current - deficit));
  if (current - target < Dom.TITHING_WIDTH_TOLERANCE_PX) return;

  const pageCols = Array.from(
    contract.table.querySelectorAll<HTMLElement>(`${Dom.TITHING_COLGROUP_SELECTOR} > col`)
  ).filter((col) => !col.hasAttribute(Dom.TITHING_CELL_ATTR));
  const targets = [nameHeader, pageCols[contract.nameIndex]].filter(
    (element): element is HTMLElement => !!element
  );
  for (const element of targets) {
    element.setAttribute(Dom.TITHING_WIDTH_ATTR, element.style.width);
    element.style.width = `${target}px`;
  }
}
