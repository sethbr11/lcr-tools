/**
 * Finds the member list table on the Member Directory or a custom report by its header labels,
 * and reads its rows. Class names on LCR pages are generated, so only header text is relied on.
 */

import { readMemberRow } from './rowReadHelper';
import { Dom, Regex, Types } from './types';
import { getBodyRows, getRelevantHeaderCells, readDataRowCells } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Tells which kind of member list a URL shows.
 *
 * @param href - Page URL.
 * @returns The page kind, or null for other pages.
 */
export function getPageKind(href: string): Types.PageKind | null {
  if (Regex.LCR_MEMBER_LIST_PATH.test(href)) return 'directory';
  if (Regex.LCR_CUSTOM_REPORT_PATH.test(href)) return 'report';
  return null;
}

/**
 * Looks for a table with a name column and a phone column. A name column without a phone
 * column means Phone Number is hidden (Member Directory) or the report lacks a phone field; a
 * phone column without a name column on the Member Directory means LCR changed the page.
 *
 * @param kind - Page kind.
 * @param root - Element or document to search.
 * @returns The verified table, or what was found instead.
 */
export function findMemberTable(
  kind: Types.PageKind,
  root: ParentNode = document
): Types.TableLookup {
  let sawName = false;
  let sawPhone = false;
  const tables = root.querySelectorAll<HTMLTableElement>(Dom.CAMPAIGN_TABLE_SELECTOR);
  for (const table of Array.from(tables)) {
    const headerRow = table.tHead?.rows[0];
    if (!headerRow) continue;
    const columns = classifyHeaders(getRelevantHeaderCells(table));
    if (columns.nameIndex !== null && columns.phoneIndexes.length > 0) {
      return { status: 'ready', contract: buildContract(table, headerRow, columns) };
    }
    sawName ||= columns.nameIndex !== null;
    sawPhone ||= columns.phoneIndexes.length > 0;
  }
  if (sawName)
    return { status: kind === 'directory' ? 'phoneHidden' : 'missingPhone', contract: null };
  if (kind === 'directory' && sawPhone) return { status: 'layoutChanged', contract: null };
  return { status: 'waiting', contract: null };
}

/**
 * Reads every body row. Rows that span columns (loading or "no results" rows) are not counted;
 * rows shaped like member rows without a readable name are counted as candidates only.
 *
 * @param contract - Verified table.
 * @returns Candidate count and the readable member rows.
 */
export function scanMemberRows(contract: Types.PageContract): Types.RowScan {
  const scan: Types.RowScan = { candidates: 0, rows: [] };
  for (const row of getBodyRows(contract.table)) {
    const cells = readDataRowCells(row, contract.minCells);
    if (!cells) continue;
    scan.candidates++;
    const info = readMemberRow(cells, contract);
    if (info) scan.rows.push({ row, info });
  }
  return scan;
}

/**
 * Re-reads a row just before it is texted, so a row LCR reused for someone else (while the Text
 * column was held during a redraw) is never texted with the earlier member's details.
 *
 * @param row - The clicked row.
 * @param info - Facts read when the row's Text cell was drawn.
 * @returns True when the row still shows the same name and number.
 */
export function rowStillShows(row: HTMLTableRowElement, info: Types.RowInfo): boolean {
  const kind = getPageKind(window.location.href);
  const contract = kind && row.isConnected ? findMemberTable(kind).contract : null;
  const cells = contract ? readDataRowCells(row, contract.minCells) : null;
  const current = contract && cells ? readMemberRow(cells, contract) : null;
  return current?.phoneKey === info.phoneKey && current.personKey === info.personKey;
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Finds the name, phone, and gender columns. Individual Phone ranks above Household Phone. */
function classifyHeaders(relevant: Types.RelevantHeaders): Types.HeaderColumns {
  const columns: Types.HeaderColumns = { nameIndex: null, phoneIndexes: [], genderIndex: null };
  const individual: number[] = [];
  const household: number[] = [];
  const other: number[] = [];
  relevant.headers.forEach((label, position) => {
    const index = relevant.indices[position];
    if (Regex.CAMPAIGN_NAME_HEADER.test(label)) columns.nameIndex ??= index;
    else if (Regex.CAMPAIGN_GENDER_HEADER.test(label)) columns.genderIndex ??= index;
    else if (Regex.CAMPAIGN_INDIVIDUAL_PHONE_HEADER.test(label)) individual.push(index);
    else if (Regex.CAMPAIGN_HOUSEHOLD_PHONE_HEADER.test(label)) household.push(index);
    else if (Regex.CAMPAIGN_PHONE_HEADER.test(label)) other.push(index);
  });
  columns.phoneIndexes = [...individual, ...household, ...other];
  return columns;
}

/** Builds the table contract from columns that include a name and a phone. */
function buildContract(
  table: HTMLTableElement,
  headerRow: HTMLTableRowElement,
  columns: Types.HeaderColumns
): Types.PageContract {
  const nameIndex = columns.nameIndex ?? 0;
  const used = [nameIndex, ...columns.phoneIndexes, columns.genderIndex ?? 0];
  return {
    table,
    headerRow,
    nameIndex,
    phoneIndexes: columns.phoneIndexes,
    genderIndex: columns.genderIndex,
    minCells: Math.max(...used) + 1,
  };
}
