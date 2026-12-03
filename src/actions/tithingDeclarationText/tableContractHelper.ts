/**
 * Finds the tithing declaration table by its header labels and reads each row.
 * The page's class names are generated and change between releases, so only header text,
 * radio inputs, and donation links are relied on.
 */

import { Constants, Dom, Regex, Types } from './types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Scans for the declaration table and verifies its columns.
 *
 * @param root - Element or document to search.
 * @returns The verified table, or a flag when a declaration table is present but changed.
 */
export function findDeclarationTable(root: ParentNode = document): Types.TableLookup {
  let layoutChanged = false;
  for (const table of Array.from(
    root.querySelectorAll<HTMLTableElement>(Dom.TITHING_TABLE_SELECTOR)
  )) {
    const headerRow = table.tHead?.rows[0];
    if (!headerRow) continue;
    const labels = getPageCells(headerRow).map(readHeaderLabel);
    const contract = buildContract(table, headerRow, labels);
    if (contract) return { contract, layoutChanged: false };
    if (Constants.TITHING_LAYOUT_SIGNAL_HEADERS.some((label) => labels.includes(label))) {
      layoutChanged = true;
    }
  }
  return { contract: null, layoutChanged };
}

/**
 * Returns every body row of the declaration table.
 *
 * @param contract - Verified table.
 * @returns Body rows in page order.
 */
export function getBodyRows(contract: Types.TableContract): HTMLTableRowElement[] {
  return Array.from(contract.table.tBodies).flatMap((body) => Array.from(body.rows));
}

/**
 * Reads every body row. Rows that span columns (loading or "no results" rows) are not counted;
 * rows shaped like member rows that cannot be read are counted as candidates only, which
 * happens while LCR shows placeholder rows or after a layout change.
 *
 * @param contract - Verified table.
 * @returns Candidate count and the readable member rows.
 */
export function scanTableRows(contract: Types.TableContract): Types.RowScan {
  const scan: Types.RowScan = { candidates: 0, rows: [] };
  for (const row of getBodyRows(contract)) {
    const cells = getPageCells(row);
    if (cells.length < contract.minCells || cells.some((cell) => cell.colSpan > 1)) continue;
    scan.candidates++;
    const info = readRow(row, contract);
    if (info) scan.rows.push({ row, info });
  }
  return scan;
}

/**
 * Builds a compact signature of every radio's checked state in the table. LCR can tick radios
 * without firing events or changing markup, so this is compared on a timer.
 *
 * @param table - Declaration table.
 * @returns One character per radio.
 */
export function readRadioSignature(table: HTMLTableElement): string {
  return Array.from(table.querySelectorAll<HTMLInputElement>(Dom.TITHING_RADIO_SELECTOR))
    .map((radio) => (radio.checked ? '1' : '0'))
    .join('');
}

/**
 * Reads the name, participant ID, and declaration state of a row.
 *
 * @param row - Body row.
 * @param contract - Verified table.
 * @returns Row facts, or null for rows that are not member rows (or no longer have radios).
 */
export function readRow(
  row: HTMLTableRowElement,
  contract: Types.TableContract
): Types.RowInfo | null {
  const cells = getPageCells(row);
  if (cells.length < contract.minCells || cells.some((cell) => cell.colSpan > 1)) return null;

  const nameText = readVisibleText(cells[contract.nameIndex]);
  if (!nameText) return null;

  const radios = contract.statusIndexes.map((index) =>
    cells[index].querySelector<HTMLInputElement>(Dom.TITHING_RADIO_SELECTOR)
  );
  if (radios.some((radio) => !radio)) return null;

  return {
    nameText,
    participantId: readParticipantId(row),
    declared: radios.some((radio) => radio?.checked === true),
  };
}

/**
 * Returns a row's cells, leaving out the cell this action adds.
 *
 * @param row - Header or body row.
 * @returns Page-owned cells.
 */
export function getPageCells(row: HTMLTableRowElement): HTMLTableCellElement[] {
  return Array.from(row.cells).filter((cell) => !cell.hasAttribute(Dom.TITHING_CELL_ATTR));
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds the table contract when every required header is present, otherwise null. */
function buildContract(
  table: HTMLTableElement,
  headerRow: HTMLTableRowElement,
  labels: string[]
): Types.TableContract | null {
  const nameIndex = labels.indexOf(Constants.TITHING_HEADER_NAME);
  const statusIndexes = Constants.TITHING_STATUS_HEADERS.map((label) => labels.indexOf(label));
  const hasRequired = Constants.TITHING_CONTRACT_HEADERS.every((label) => labels.includes(label));
  if (nameIndex < 0 || statusIndexes.some((index) => index < 0) || !hasRequired) return null;
  return { table, headerRow, nameIndex, statusIndexes, minCells: labels.length };
}

/** Reads a header cell's label, lowercased and without trailing icons or sort markers. */
function readHeaderLabel(cell: HTMLTableCellElement): string {
  const hidden = cell.querySelector(Dom.TITHING_HIDDEN_LABEL_SELECTOR);
  const text = (hidden?.textContent || cell.textContent || '').toLowerCase();
  return text
    .replace(Regex.MULTIPLE_SPACES, ' ')
    .trim()
    .replace(Regex.HEADER_LABEL_TAIL, '')
    .trim();
}

/** Reads a cell's visible text, skipping the hidden mobile column labels. */
function readVisibleText(cell: HTMLTableCellElement): string {
  const clone = cell.cloneNode(true) as HTMLTableCellElement;
  clone.querySelectorAll(Dom.TITHING_HIDDEN_LABEL_SELECTOR).forEach((node) => node.remove());
  return (clone.textContent || '').replace(Regex.MULTIPLE_SPACES, ' ').trim();
}

/** Reads the participant ID from the row's first donation link, or null. */
function readParticipantId(row: HTMLTableRowElement): string | null {
  const link = row.querySelector<HTMLAnchorElement>(Dom.TITHING_PARTICIPANT_LINK_SELECTOR);
  return link?.href.match(Regex.PARTICIPANT_ID_PARAM)?.[1] || null;
}
