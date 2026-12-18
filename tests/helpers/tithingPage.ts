import { vi } from 'vitest';
import { Dom } from '@/actions/tithingDeclarationText/types';
import {
  DOE_CONTACT,
  DOE_RECORD,
  type FixtureRow,
  makeContact,
  makeRecord,
  mockExtensionStorage,
  mockPageData,
} from './tithingFixtures';

/* ==========================================================================
   TESTING FUNCTIONS
   ========================================================================== */

/** Mocks a page-level test can inspect or drive. */
export interface TithingPageMocks {
  /** In-memory extension storage and a way to fire storage changes. */
  storage: ReturnType<typeof mockExtensionStorage>;
  /** Every link the action opened (sms: links). */
  openedLinks: string[];
  /** Clipboard writes. */
  writeText: ReturnType<typeof vi.fn>;
}

/**
 * Rows for page-level tests: Smith has not declared and has a phone, Doe declared Full, and
 * Member has not declared but shares no phone.
 */
export const SAMPLE_ROWS: FixtureRow[] = [
  { name: 'Smith, John Michael', participantId: '1000001' },
  { name: 'Doe, Jane', participantId: '1000002', declared: 'full' },
  { name: 'Member, Test', participantId: '1000003' },
];

/**
 * Mocks storage, link opening, the clipboard, the declaration GraphQL request, and the
 * Directory contacts message for the three sample rows.
 *
 * @returns Mocks to inspect.
 */
export function setupTithingPage(): TithingPageMocks {
  const storage = mockExtensionStorage();
  const openedLinks: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    openedLinks.push(this.href);
  });
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  mockPageData(
    [
      makeRecord(),
      makeRecord({ ...DOE_RECORD, status: 'FULL' }),
      makeRecord({
        name: 'Test Member',
        nameSort: 'Member, Test',
        participantId: '1000003',
        uuId: 'member-uuid-3',
        hohUuId: 'member-uuid-3',
      }),
    ],
    [
      makeContact(),
      makeContact(DOE_CONTACT),
      makeContact({
        uuid: 'member-uuid-3',
        householdUuid: 'household-uuid-3',
        name: 'Member, Test',
        givenName: 'Test',
        surname: 'Member',
        phoneDial: null,
        phoneDisplay: null,
      }),
    ]
  );
  return { storage, openedLinks, writeText };
}

/**
 * Adds Next.js page data carrying a synthetic org and unit.
 *
 * @param orgId - Org ID.
 * @param unitNumber - Unit number.
 */
export function addNextData(orgId: number, unitNumber: number): void {
  const script = document.createElement('script');
  script.id = '__NEXT_DATA__';
  script.type = 'application/json';
  script.textContent = JSON.stringify({ props: { security: { unit: { orgId, unitNumber } } } });
  document.body.appendChild(script);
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
