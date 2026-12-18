import { Constants, Dom, type Types } from '@/actions/textCampaigns/types';
import type { MockStorage } from './textingFixtures';

/* ==========================================================================
   TESTING FUNCTIONS
   ========================================================================== */

/** Synthetic member list row. */
export interface MemberRow {
  /** Name shown in the row ("Last, First Middle"). */
  name: string;
  /** Phone shown in the Phone Number or Individual Phone column. */
  phone?: string;
  /** Phone shown in the Household Phone column. */
  householdPhone?: string;
  /** Gender shown in the Gender column. */
  gender?: string;
}

/** Header labels of a synthetic Member Directory table. */
export const DIRECTORY_HEADERS = ['Name', 'Gender', 'Age', 'Phone Number', 'E-mail'];

/** Header labels of a synthetic custom report with phone fields. */
export const REPORT_HEADERS = ['Name', 'Gender', 'Household Phone', 'Individual Phone'];

/** Header labels of a synthetic custom report without phone fields. */
export const REPORT_NO_PHONE_HEADERS = ['Name', 'Age', 'Birth Date'];

/** Path of the Member Directory page. */
export const DIRECTORY_PATH = '/mlt/records/member-list';

/** Path of a synthetic custom report page. */
export const REPORT_PATH = '/mlt/report/custom-reports-details/report-uuid-1';

/** Rows for page tests: two people sharing a number, one more member, and one with no number. */
export const SAMPLE_MEMBERS: MemberRow[] = [
  { name: 'Smith, John Michael', phone: '555-555-0101', gender: 'Male' },
  { name: 'Smith, Mary', phone: '555-555-0101', gender: 'Female' },
  { name: 'Doe, Jane', phone: '(555) 555-0102', gender: 'Female' },
  { name: 'Member, Test', phone: '', gender: 'Male' },
];

/** Returns the cell text a synthetic row shows under a header. */
function cellText(header: string, row: MemberRow): string {
  if (header === 'Name') return `<a href="#member">${row.name}</a>`;
  if (header === 'Gender') return row.gender ?? '';
  if (header === 'Phone Number' || header === 'Individual Phone') return row.phone ?? '';
  if (header === 'Household Phone') return row.householdPhone ?? '';
  return '[MOCK_TEXT]';
}

/**
 * Builds a synthetic member list table.
 *
 * @param rows - Rows to include.
 * @param headers - Header labels.
 * @returns Table HTML.
 */
export function buildMemberTableHtml(rows: MemberRow[], headers: string[]): string {
  const body = rows
    .map((row) => `<tr>${headers.map((h) => `<td>${cellText(h, row)}</td>`).join('')}</tr>`)
    .join('');
  return `<table>
    <colgroup>${headers.map(() => '<col />').join('')}</colgroup>
    <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${body}</tbody>
  </table>`;
}

/**
 * Moves the test page to a path and replaces the body with a synthetic member list table.
 *
 * @param path - Page path (Member Directory or custom report).
 * @param rows - Rows to include.
 * @param headers - Header labels.
 * @returns The table element.
 */
export function mountMemberTable(
  path: string,
  rows: MemberRow[],
  headers: string[]
): HTMLTableElement {
  window.history.replaceState({}, '', path);
  document.body.innerHTML = buildMemberTableHtml(rows, headers);
  return document.querySelector('table') as HTMLTableElement;
}

/**
 * Builds a synthetic campaign.
 *
 * @param overrides - Fields to change.
 * @returns Campaign.
 */
export function makeCampaign(overrides: Partial<Types.Campaign> = {}): Types.Campaign {
  return {
    id: 'aaaa1111',
    salt: 'bbbb2222',
    name: 'Temple night',
    message: 'Hi {greeting}! Join us Friday.\n{link}',
    greetingStyle: 'formal',
    link: '',
    createdAt: '2026-01-05T12:00:00.000Z',
    ...overrides,
  };
}

/**
 * Saves campaigns in mocked storage.
 *
 * @param storage - Mocked storage.
 * @param campaigns - Campaigns to save.
 * @param activeId - Selected campaign ID, or null.
 */
export function seedCampaigns(
  storage: MockStorage,
  campaigns: Types.Campaign[],
  activeId: string | null
): void {
  storage.store[Constants.CAMPAIGN_STORE_KEY] = {
    campaigns,
    activeId,
    textingMethod: 'sms',
    panelCollapsed: false,
  };
}

/**
 * Returns the Text cell of a body row.
 *
 * @param index - Row index.
 * @returns The cell, or undefined when the row has none.
 */
export function textCell(index: number): HTMLTableCellElement | undefined {
  return document.querySelectorAll<HTMLTableCellElement>(`td[${Dom.TEXTING_COLUMN_ATTR}]`)[index];
}

/**
 * Returns the panel status line text.
 *
 * @returns Status text, or an empty string when the panel is not shown.
 */
export function panelStatus(): string {
  return document.getElementById(Dom.CAMPAIGN_STATUS_ID)?.textContent ?? '';
}
