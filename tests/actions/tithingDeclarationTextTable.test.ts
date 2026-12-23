import { afterEach, describe, expect, it } from 'vitest';
import {
  ensureInjectedHeaderCell,
  ensureInjectedRowCell,
  getBodyRows,
  observePageMutations,
  removeInjectedColumn,
} from '@/utils';
import {
  findDeclarationTable,
  readRow,
} from '@/actions/tithingDeclarationText/tableContractHelper';
import { Dom } from '@/actions/tithingDeclarationText/types';
import { DECLARATION_HEADERS, mountDeclarationTable } from '../helpers/tithingFixtures';
import { waitForAssertion } from '../helpers/waitFor';

const ROWS = [
  { name: 'Smith, John Michael', participantId: '1000001' },
  { name: 'Doe, Jane', participantId: '1000002', declared: 'full' as const },
  { name: 'Member, Test', participantId: null },
];

afterEach(() => {
  document.body.innerHTML = '';
});

describe('tithing declaration table contract', () => {
  it('verifies the table by header labels and reads column indexes', () => {
    mountDeclarationTable(ROWS);
    const lookup = findDeclarationTable();
    expect(lookup.layoutChanged).toBe(false);
    expect(lookup.contract?.nameIndex).toBe(0);
    expect(lookup.contract?.statusIndexes).toEqual([4, 5, 6]);
    expect(lookup.contract?.minCells).toBe(10);
  });

  it('flags a layout change when declaration headers remain but columns moved', () => {
    const headers = DECLARATION_HEADERS.filter((label) => label !== 'Part');
    mountDeclarationTable(ROWS, headers);
    expect(findDeclarationTable()).toEqual({ contract: null, layoutChanged: true });
  });

  it('ignores unrelated tables without warning', () => {
    document.body.innerHTML = '<table><thead><tr><th>Other</th></tr></thead></table>';
    expect(findDeclarationTable()).toEqual({ contract: null, layoutChanged: false });
  });

  it('reads visible name, participant ID, and declared state from each row', () => {
    mountDeclarationTable(ROWS);
    const contract = findDeclarationTable().contract!;
    const rows = getBodyRows(contract.table).map((row) => readRow(row, contract));
    expect(rows).toEqual([
      { nameText: 'Smith, John Michael', participantId: '1000001', declared: false },
      { nameText: 'Doe, Jane', participantId: '1000002', declared: true },
      { nameText: 'Member, Test', participantId: null, declared: false },
    ]);
  });

  it('skips rows that span columns or lost their status radios', () => {
    const table = mountDeclarationTable(ROWS);
    const contract = findDeclarationTable().contract!;
    const [first, second] = getBodyRows(contract.table);
    first.cells[4].querySelector('input')?.remove();
    expect(readRow(first, contract)).toBeNull();

    second.cells[0].colSpan = 2;
    expect(readRow(second, contract)).toBeNull();
    expect(table).toBeTruthy();
  });
});

describe('Text column injection', () => {
  it('appends one header, col, and cell per row, idempotently', () => {
    const table = mountDeclarationTable(ROWS);
    const contract = findDeclarationTable().contract!;
    for (let pass = 0; pass < 2; pass++) {
      ensureInjectedHeaderCell(contract);
      getBodyRows(contract.table).forEach((row) => ensureInjectedRowCell(row));
    }
    expect(table.querySelectorAll(`th[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(1);
    expect(table.querySelectorAll(`col[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(1);
    expect(table.querySelectorAll(`td[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(3);
    expect(contract.headerRow.lastElementChild?.textContent).toBe('Text');

    // A re-verified contract ignores the injected column
    expect(findDeclarationTable().contract?.minCells).toBe(10);
  });

  it('moves its cell back to the end when the page appends cells after it', () => {
    mountDeclarationTable(ROWS);
    const contract = findDeclarationTable().contract!;
    const row = getBodyRows(contract.table)[0];
    const cell = ensureInjectedRowCell(row);
    row.appendChild(document.createElement('td'));
    expect(ensureInjectedRowCell(row)).toBe(cell);
    expect(row.lastElementChild).toBe(cell);
  });

  it('removes everything it added', () => {
    const table = mountDeclarationTable(ROWS);
    const contract = findDeclarationTable().contract!;
    ensureInjectedHeaderCell(contract);
    getBodyRows(contract.table).forEach((row) => ensureInjectedRowCell(row));
    removeInjectedColumn();
    expect(table.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
    expect(contract.headerRow.cells).toHaveLength(10);
  });

  it('reacts to page mutations but not to its own', async () => {
    mountDeclarationTable(ROWS);
    const contract = findDeclarationTable().contract!;
    let calls = 0;
    const stop = observePageMutations(() => calls++);

    ensureInjectedRowCell(getBodyRows(contract.table)[0]).textContent = 'own change';
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(calls).toBe(0);

    contract.table.tBodies[0].appendChild(document.createElement('tr'));
    await waitForAssertion(() => expect(calls).toBe(1));
    stop();
  });
});
