import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ensureHeaderCell,
  ensureRowCell,
  removeInjectedColumn,
} from '@/actions/tithingDeclarationText/columnInjectionHelper';
import {
  fitTextColumn,
  restoreColumnWidths,
} from '@/actions/tithingDeclarationText/columnWidthHelper';
import {
  findDeclarationTable,
  getBodyRows,
} from '@/actions/tithingDeclarationText/tableContractHelper';
import { Dom, Types } from '@/actions/tithingDeclarationText/types';
import { mountDeclarationTable } from '../helpers/tithingFixtures';

/** Layout numbers a test pretends the browser measured. */
interface FakeLayout {
  table: number;
  container: number;
  nameHeader: number;
  textHeader: number;
  button: number;
}

/** Makes an element report a fixed rendered width. */
function stubWidth(element: Element, width: number): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({ width }) as DOMRect,
  });
}

/** Builds a table with the Text column injected and fake layout measurements. */
function setup(layout: FakeLayout): Types.TableContract {
  const table = mountDeclarationTable([{ name: 'Smith, John Michael', participantId: '1000001' }]);
  const wrapper = document.createElement('div');
  table.replaceWith(wrapper);
  wrapper.appendChild(table);

  const contract = findDeclarationTable().contract!;
  ensureHeaderCell(contract);
  const cell = ensureRowCell(getBodyRows(contract)[0]);
  const button = document.createElement('button');
  cell.appendChild(button);

  Object.defineProperty(wrapper, 'clientWidth', { configurable: true, value: layout.container });
  stubWidth(table, layout.table);
  stubWidth(contract.headerRow.cells[0], layout.nameHeader);
  stubWidth(contract.headerRow.querySelector(`th[${Dom.TITHING_CELL_ATTR}]`)!, layout.textHeader);
  stubWidth(button, layout.button);
  return contract;
}

/** Returns the page's own name col. */
function nameCol(contract: Types.TableContract): HTMLElement {
  return contract.table.querySelector('colgroup > col') as HTMLElement;
}

describe('Text column width', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('gives the Text column room for its widest label', () => {
    const contract = setup({
      table: 900,
      container: 1000,
      nameHeader: 300,
      textHeader: 150,
      button: 120,
    });
    fitTextColumn(contract);
    const header = contract.headerRow.querySelector<HTMLElement>(`th[${Dom.TITHING_CELL_ATTR}]`)!;
    expect(header.style.width).toBe('120px');
    expect(
      contract.table.querySelector<HTMLElement>(`col[${Dom.TITHING_CELL_ATTR}]`)!.style.width
    ).toBe('120px');
    expect(nameCol(contract).style.width).toBe('');
  });

  it('never makes the Text column narrower than the minimum', () => {
    const contract = setup({
      table: 900,
      container: 1000,
      nameHeader: 300,
      textHeader: 150,
      button: 40,
    });
    fitTextColumn(contract);
    const header = contract.headerRow.querySelector<HTMLElement>(`th[${Dom.TITHING_CELL_ATTR}]`)!;
    expect(header.style.width).toBe(`${Dom.TITHING_COLUMN_MIN_WIDTH_PX}px`);
  });

  it('narrows the name column when the table would overflow its container', () => {
    const contract = setup({
      table: 1100,
      container: 1000,
      nameHeader: 400,
      textHeader: 120,
      button: 80,
    });
    fitTextColumn(contract);
    expect(nameCol(contract).style.width).toBe('300px');
    expect(contract.headerRow.cells[0].style.width).toBe('300px');
  });

  it('narrows the name column when the Text column is squeezed', () => {
    const contract = setup({
      table: 1000,
      container: 1000,
      nameHeader: 400,
      textHeader: 40,
      button: 80,
    });
    fitTextColumn(contract);
    expect(nameCol(contract).style.width).toBe(`${400 - (Dom.TITHING_COLUMN_MIN_WIDTH_PX - 40)}px`);
  });

  it('keeps the name column readable', () => {
    const contract = setup({
      table: 1300,
      container: 1000,
      nameHeader: 250,
      textHeader: 120,
      button: 80,
    });
    fitTextColumn(contract);
    expect(nameCol(contract).style.width).toBe(`${Dom.TITHING_NAME_MIN_WIDTH_PX}px`);
  });

  it('restores original widths on each pass and on removal', () => {
    const contract = setup({
      table: 1100,
      container: 1000,
      nameHeader: 400,
      textHeader: 120,
      button: 80,
    });
    nameCol(contract).style.width = '35%';
    fitTextColumn(contract);
    fitTextColumn(contract);
    expect(nameCol(contract).style.width).toBe('300px');
    expect(nameCol(contract).getAttribute(Dom.TITHING_WIDTH_ATTR)).toBe('35%');

    restoreColumnWidths();
    expect(nameCol(contract).style.width).toBe('35%');
    expect(nameCol(contract).hasAttribute(Dom.TITHING_WIDTH_ATTR)).toBe(false);

    fitTextColumn(contract);
    removeInjectedColumn();
    expect(nameCol(contract).style.width).toBe('35%');
    expect(contract.headerRow.cells[0].style.width).toBe('');
    expect(document.querySelectorAll(`[${Dom.TITHING_WIDTH_ATTR}]`)).toHaveLength(0);
  });
});
