import { expect, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { Constants, Dom, type Types } from '@/actions/tithingDeclarationText/types';
import { jsonResponse } from './responseFixtures';
import { waitForAssertion } from './waitFor';

/* ==========================================================================
   TESTING FUNCTIONS
   ========================================================================== */

/** Synthetic declaration table row. */
export interface FixtureRow {
  /** Name shown in the row ("Last, First Middle"). */
  name: string;
  /** Participant ID used in donation links, or null for rows without links. */
  participantId?: string | null;
  /** Checked status radio, or null when not declared. */
  declared?: 'full' | 'part' | 'non' | null;
}

/** Header labels of the real declaration table, in order. */
export const DECLARATION_HEADERS = [
  'Name',
  'Tithing',
  'Fast Offerings',
  'Total Donations',
  'Full',
  'Part',
  'Non',
  'Declared by Member',
  'Declared by Bishop',
  'Done',
];

/** Builds a header cell with the page's hidden mobile label span. */
function headerCell(label: string): string {
  return `<th scope="col" role="columnheader"><span aria-hidden="true">${label}</span>${label}</th>`;
}

/** Builds a body cell with the page's hidden mobile label span. */
function bodyCell(label: string, content: string): string {
  return `<td><span aria-hidden="true">${label}</span>${content}</td>`;
}

/** Builds the markup of one synthetic member row. */
function rowHtml(row: FixtureRow): string {
  const link = (category: string): string =>
    row.participantId
      ? `<a href="/participants/participant-info?id=${row.participantId}&tab=donations&dateType=current${category}"><p>$0.00</p></a>`
      : '<p>$0.00</p>';
  const radio = (status: 'full' | 'part' | 'non'): string =>
    `<input type="radio" name="status-${row.name}" ${row.declared === status ? 'checked' : ''} />`;
  return `<tr role="row">
    ${bodyCell('Name', row.name)}
    ${bodyCell('Tithing', link('&category=Tithing'))}
    ${bodyCell('Fast Offerings', link('&category=Fast+Offerings'))}
    ${bodyCell('Total Donations', link(''))}
    ${bodyCell('Full', radio('full'))}
    ${bodyCell('Part', radio('part'))}
    ${bodyCell('Non', radio('non'))}
    ${bodyCell('Declared by Member', '<input type="radio" />')}
    ${bodyCell('Declared by Bishop', '<input type="radio" />')}
    ${bodyCell('Done', '<svg role="presentation"></svg>')}
  </tr>`;
}

/**
 * Builds the declaration table markup with synthetic rows.
 *
 * @param rows - Rows to include.
 * @param headers - Header labels (override to simulate a layout change).
 * @returns Table HTML.
 */
export function buildDeclarationTableHtml(
  rows: FixtureRow[],
  headers: string[] = DECLARATION_HEADERS
): string {
  return `<table role="table">
    <colgroup>${headers.map(() => '<col />').join('')}</colgroup>
    <thead><tr role="row">${headers.map(headerCell).join('')}</tr></thead>
    <tbody>${rows.map(rowHtml).join('')}</tbody>
  </table>`;
}

/**
 * Replaces the document body with a synthetic declaration table.
 *
 * @param rows - Rows to include.
 * @param headers - Header labels.
 * @returns The table element.
 */
export function mountDeclarationTable(
  rows: FixtureRow[],
  headers: string[] = DECLARATION_HEADERS
): HTMLTableElement {
  document.body.innerHTML = buildDeclarationTableHtml(rows, headers);
  return document.querySelector('table') as HTMLTableElement;
}

/** Declaration record fields for the second synthetic member, Doe, Jane. */
export const DOE_RECORD: Partial<Types.DeclarationRecord> = {
  name: 'Jane Doe',
  nameSort: 'Doe, Jane',
  participantId: '1000002',
  uuId: 'member-uuid-2',
  hohUuId: 'member-uuid-2',
  gender: 'FEMALE',
};

/** Directory contact fields for the second synthetic member, Doe, Jane. */
export const DOE_CONTACT: Partial<Types.DirectoryContact> = {
  uuid: 'member-uuid-2',
  householdUuid: 'household-uuid-2',
  name: 'Doe, Jane',
  givenName: 'Jane',
  surname: 'Doe',
};

/**
 * Builds a synthetic Directory contact.
 *
 * @param overrides - Fields to change.
 * @returns Contact.
 */
export function makeContact(
  overrides: Partial<Types.DirectoryContact> = {}
): Types.DirectoryContact {
  return {
    uuid: 'member-uuid-1',
    householdUuid: 'household-uuid-1',
    head: true,
    name: 'Smith, John Michael',
    givenName: 'John Michael',
    surname: 'Smith',
    phoneDial: '+15555550101',
    phoneDisplay: '555-0101',
    ...overrides,
  };
}

/**
 * Builds a synthetic declaration record.
 *
 * @param overrides - Fields to change.
 * @returns Record.
 */
export function makeRecord(
  overrides: Partial<Types.DeclarationRecord> = {}
): Types.DeclarationRecord {
  return {
    name: 'John Michael Smith',
    nameSort: 'Smith, John Michael',
    status: null,
    gender: 'MALE',
    participantId: '1000001',
    uuId: 'member-uuid-1',
    hohUuId: 'member-uuid-1',
    ...overrides,
  };
}

/**
 * Answers the page's declaration GraphQL request and the Directory contacts message.
 *
 * @param records - Declaration records the GraphQL request returns.
 * @param contacts - Contacts the background Directory request returns.
 */
export function mockPageData(
  records: Types.DeclarationRecord[],
  contacts: Types.DirectoryContact[]
): void {
  // A fresh Response per call: a body can only be read once
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    jsonResponse({ data: { tithingDeclarationStatus: { details: records } } })
  );
  vi.spyOn(browser.runtime, 'sendMessage').mockResolvedValue({ ok: true, contacts } as never);
}

/** Waits for the maintenance modal, then checks nothing was added to the page or loaded. */
export async function expectLayoutWarningOnly(): Promise<void> {
  await waitForAssertion(() =>
    expect(document.getElementById(Dom.MAINTENANCE_MODAL_ID)?.textContent).toContain(
      Constants.TITHING_LAYOUT_REASON
    )
  );
  expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
  expect(browser.runtime.sendMessage).not.toHaveBeenCalled();
}

/**
 * Backs browser.storage.local with an in-memory object and adds a controllable onChanged.
 *
 * @returns The store and a function that fires onChanged listeners.
 */
export function mockExtensionStorage(): {
  store: Record<string, unknown>;
  emitChange: (key: string, newValue: unknown) => void;
} {
  const store: Record<string, unknown> = {};
  const listeners = new Set<(changes: Record<string, unknown>, area: string) => void>();
  vi.spyOn(browser.storage.local, 'get').mockImplementation(async (keys) => {
    if (typeof keys === 'string') return { [keys]: store[keys] };
    return { ...store };
  });
  vi.spyOn(browser.storage.local, 'set').mockImplementation(async (items) => {
    Object.assign(store, items);
  });
  vi.spyOn(browser.storage.local, 'remove').mockImplementation(async (keys) => {
    for (const key of Array.isArray(keys) ? keys : [keys]) delete store[key];
  });
  Object.assign(browser.storage, {
    onChanged: {
      addListener: (fn: (changes: Record<string, unknown>, area: string) => void) =>
        listeners.add(fn),
      removeListener: (fn: (changes: Record<string, unknown>, area: string) => void) =>
        listeners.delete(fn),
    },
  });
  const emitChange = (key: string, newValue: unknown): void => {
    store[key] = newValue;
    listeners.forEach((fn) => fn({ [key]: { newValue } }, 'local'));
  };
  return { store, emitChange };
}
