import { afterEach, describe, expect, it } from 'vitest';
import {
  findMemberTable,
  getPageKind,
  scanMemberRows,
} from '@/actions/textCampaigns/pageContractHelper';
import type { Types } from '@/actions/textCampaigns/types';
import { ensureInjectedHeaderCell, ensureInjectedRowCell, getBodyRows } from '@/utils';
import {
  DIRECTORY_HEADERS,
  DIRECTORY_PATH,
  mountMemberTable,
  REPORT_HEADERS,
  REPORT_NO_PHONE_HEADERS,
  REPORT_PATH,
  SAMPLE_MEMBERS,
} from '../helpers/campaignFixtures';

afterEach(() => {
  document.body.innerHTML = '';
  window.history.replaceState({}, '', '/');
});

/** Returns the verified contract of the mounted table, failing the test when there is none. */
function readyContract(kind: Types.PageKind): Types.PageContract {
  const lookup = findMemberTable(kind);
  expect(lookup.status).toBe('ready');
  if (!lookup.contract) throw new Error('No contract');
  return lookup.contract;
}

describe('getPageKind', () => {
  it('recognizes the Member Directory and custom reports', () => {
    const base = 'https://lcr.churchofjesuschrist.org';
    expect(getPageKind(`${base}${DIRECTORY_PATH}`)).toBe('directory');
    expect(getPageKind(`${base}${REPORT_PATH}`)).toBe('report');
    expect(getPageKind(`${base}/mlt/report/members-moved-in`)).toBeNull();
  });
});

describe('findMemberTable', () => {
  it('finds the name, phone, and gender columns on the Member Directory', () => {
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    const contract = readyContract('directory');
    expect(contract.nameIndex).toBe(0);
    expect(contract.phoneIndexes).toEqual([3]);
    expect(contract.genderIndex).toBe(1);
    expect(contract.minCells).toBe(4);
  });

  it('ranks Individual Phone above Household Phone on custom reports', () => {
    mountMemberTable(REPORT_PATH, SAMPLE_MEMBERS, REPORT_HEADERS);
    expect(readyContract('report').phoneIndexes).toEqual([3, 2]);
  });

  it('asks for a phone field on a custom report without one', () => {
    mountMemberTable(REPORT_PATH, SAMPLE_MEMBERS, REPORT_NO_PHONE_HEADERS);
    expect(findMemberTable('report')).toEqual({ status: 'missingPhone', contract: null });
  });

  it('reports a hidden Phone Number column on the Member Directory, not a layout change', () => {
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, ['Name', 'Gender', 'Age']);
    expect(findMemberTable('directory')).toEqual({ status: 'phoneHidden', contract: null });
  });

  it('flags a Member Directory table that lost its name column as a layout change', () => {
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, ['Gender', 'Age', 'Phone Number']);
    expect(findMemberTable('directory').status).toBe('layoutChanged');
  });

  it('waits when no member table is on the page yet', () => {
    document.body.innerHTML = '<table><thead><tr><th>Unit</th></tr></thead></table>';
    expect(findMemberTable('directory').status).toBe('waiting');
    expect(findMemberTable('report').status).toBe('waiting');
  });

  it('still finds the table after the Text column is added', () => {
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    const contract = readyContract('directory');
    ensureInjectedHeaderCell(contract);
    getBodyRows(contract.table).forEach((row) => ensureInjectedRowCell(row));
    expect(readyContract('directory').phoneIndexes).toEqual([3]);
  });
});

describe('scanMemberRows', () => {
  it('reads names, numbers, and gender from each row', () => {
    mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS, DIRECTORY_HEADERS);
    const { rows, candidates } = scanMemberRows(readyContract('directory'));
    expect(candidates).toBe(4);
    expect(rows[0].info).toMatchObject({
      firstName: 'John',
      lastName: 'Smith',
      gender: 'Male',
      phoneDisplay: '555-555-0101',
      phoneDial: '5555550101',
      phoneKey: '5555550101',
    });
    expect(rows[2].info).toMatchObject({ phoneDisplay: '(555) 555-0102', phoneKey: '5555550102' });
    expect(rows[3].info).toMatchObject({ phoneDisplay: '', phoneKey: '' });
  });

  it('falls back to Household Phone when Individual Phone is empty', () => {
    mountMemberTable(
      REPORT_PATH,
      [{ name: 'Doe, Jane', phone: '', householdPhone: '+1 555-555-0103' }],
      REPORT_HEADERS
    );
    const [row] = scanMemberRows(readyContract('report')).rows;
    expect(row.info).toMatchObject({ phoneDial: '+15555550103', phoneKey: '5555550103' });
  });

  it('skips spanning rows and counts nameless rows as candidates only', () => {
    const table = mountMemberTable(DIRECTORY_PATH, SAMPLE_MEMBERS.slice(0, 1), DIRECTORY_HEADERS);
    const body = table.tBodies[0];
    body.insertAdjacentHTML('beforeend', '<tr><td colspan="5">Loading…</td></tr>');
    body.insertAdjacentHTML('beforeend', '<tr><td></td><td></td><td></td><td></td><td></td></tr>');
    const scan = scanMemberRows(readyContract('directory'));
    expect(scan.candidates).toBe(2);
    expect(scan.rows).toHaveLength(1);
  });

  it('ignores digit runs too short to be a phone number', () => {
    mountMemberTable(
      DIRECTORY_PATH,
      [{ name: 'Doe, Jane', phone: 'ext 12345' }],
      DIRECTORY_HEADERS
    );
    expect(scanMemberRows(readyContract('directory')).rows[0].info.phoneKey).toBe('');
  });

  it('does not run two numbers in one cell together into one', () => {
    mountMemberTable(
      DIRECTORY_PATH,
      [{ name: 'Doe, Jane', phone: '555-555-0101 555-555-0102' }],
      DIRECTORY_HEADERS
    );
    expect(scanMemberRows(readyContract('directory')).rows[0].info.phoneKey).toBe('');
  });
});
