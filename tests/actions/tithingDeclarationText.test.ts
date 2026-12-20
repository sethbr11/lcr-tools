import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { runTithingDeclarationText } from '@/actions/tithingDeclarationText';
import { hashLogKey } from '@/actions/tithingDeclarationText/textedLogHelper';
import { Constants, Dom } from '@/actions/tithingDeclarationText/types';
import {
  DECLARATION_HEADERS,
  expectLayoutWarningOnly,
  mountDeclarationTable,
} from '../helpers/tithingFixtures';
import {
  addNextData,
  SAMPLE_ROWS as ROWS,
  setupTithingPage,
  textCell,
  type TithingPageMocks,
} from '../helpers/tithingPage';
import { settle, waitForAssertion, waitForElement } from '../helpers/waitFor';

/** Returns the declaration years the page's GraphQL requests asked for, in order. */
function requestedYears(): number[] {
  return vi
    .mocked(fetch)
    .mock.calls.map(([, init]) => JSON.parse(String(init?.body)).variables.year as number);
}

/** Returns the first row's Text button once it renders. */
function firstButton(): Promise<HTMLButtonElement> {
  return waitForElement<HTMLButtonElement>(`td[${Dom.TEXTING_COLUMN_ATTR}] button`);
}

describe('runTithingDeclarationText', () => {
  let page: TithingPageMocks;
  let stop: () => void = () => {};

  beforeEach(() => {
    vi.restoreAllMocks();
    page = setupTithingPage();
  });

  afterEach(() => {
    stop();
    stop = () => {};
    document.body.innerHTML = '';
    window.history.replaceState({}, '', '/');
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('adds Text buttons only for households that have not declared', async () => {
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();

    const button = await waitForElement<HTMLButtonElement>(`td[${Dom.TEXTING_COLUMN_ATTR}] button`);
    expect(button.textContent).toBe(Constants.TEXTING_BUTTON_LABEL);
    expect(textCell(1)?.textContent).toBe('');
    await waitForAssertion(() =>
      expect(textCell(2)?.textContent).toBe(Constants.TEXTING_NO_NUMBER_LABEL)
    );
    expect(document.querySelector(`th[${Dom.TEXTING_COLUMN_ATTR}]`)?.textContent).toBe('Text');
    expect(browser.runtime.sendMessage).toHaveBeenCalledWith({
      type: Constants.DIRECTORY_CONTACTS_MESSAGE_TYPE,
      unitNumber: '12345',
    });
  });

  it('copies the message, opens an sms: link, and marks the household texted', async () => {
    page.storage.store[Constants.TITHING_SETTINGS_KEY] = { textingMethod: 'sms' };
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();

    const button = await waitForElement<HTMLButtonElement>(`td[${Dom.TEXTING_COLUMN_ATTR}] button`);
    button.click();

    expect(page.openedLinks).toHaveLength(1);
    expect(page.openedLinks[0]).toMatch(/^sms:\+15555550101\?body=Hi%20Brother%20Smith!/);
    expect(page.writeText).toHaveBeenCalledWith(expect.stringMatching(/^Hi Brother Smith! /));
    await waitForAssertion(() =>
      expect(textCell(0)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe(Dom.TEXTING_TEXTED_STATE)
    );
    expect(textCell(0)?.textContent).toMatch(/^Texted ✓ /);

    const log = page.storage.store[Constants.TITHING_LOG_KEY] as Record<string, string>;
    const keys = Object.keys(log);
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(log)).not.toContain('member-uuid');
  });

  it('does not text a household that was declared since its button was drawn', async () => {
    page.storage.store[Constants.TITHING_SETTINGS_KEY] = { textingMethod: 'sms' };
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    const button = await waitForElement<HTMLButtonElement>(`td[${Dom.TEXTING_COLUMN_ATTR}] button`);
    const radio = document.querySelector<HTMLInputElement>(
      `tbody tr ${Dom.TITHING_RADIO_SELECTOR}`
    );
    if (!radio) throw new Error('No radio');
    radio.checked = true;

    button.click();

    expect(page.openedLinks).toHaveLength(0);
    expect(page.storage.store[Constants.TITHING_LOG_KEY]).toBeUndefined();
  });

  it('removes a texted mark with the × button without texting again', async () => {
    page.storage.store[Constants.TITHING_SETTINGS_KEY] = { textingMethod: 'sms' };
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();

    (await waitForElement<HTMLButtonElement>(`td[${Dom.TEXTING_COLUMN_ATTR}] button`)).click();
    const unmark = await waitForElement<HTMLButtonElement>(
      `td[${Dom.TEXTING_COLUMN_ATTR}] button[aria-label="${Constants.TEXTING_UNMARK_TITLE}"]`
    );
    expect(unmark.textContent).toBe(Constants.TEXTING_UNMARK_LABEL);
    unmark.click();

    await waitForAssertion(() =>
      expect(textCell(0)?.textContent).toBe(Constants.TEXTING_BUTTON_LABEL)
    );
    expect(textCell(0)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe('text');
    expect(page.storage.store[Constants.TITHING_LOG_KEY]).toEqual({});
    expect(page.openedLinks).toHaveLength(1);
  });

  it('shows the copy popover in copy mode, with working Copy buttons', async () => {
    page.storage.store[Constants.TITHING_SETTINGS_KEY] = { textingMethod: 'copy' };
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();

    const button = await waitForElement<HTMLButtonElement>(`td[${Dom.TEXTING_COLUMN_ATTR}] button`);
    button.click();
    const popover = await waitForElement(`#${Dom.TEXTING_POPOVER_ID}`);
    expect(popover.textContent).toContain('555-0101');
    expect(popover.textContent).toContain('Hi Brother Smith!');
    expect(page.openedLinks).toHaveLength(0);

    const popoverButton = (label: string): HTMLButtonElement =>
      Array.from(popover.querySelectorAll('button')).find((b) => b.textContent === label)!;
    popoverButton(Constants.TEXTING_COPY_NUMBER_LABEL).click();
    await waitForAssertion(() => expect(page.writeText).toHaveBeenLastCalledWith('555-0101'));
    expect(popover.textContent).toContain(Constants.TEXTING_COPIED_LABEL);
    popoverButton(Constants.TEXTING_COPY_MESSAGE_LABEL).click();
    await waitForAssertion(() =>
      expect(page.writeText).toHaveBeenLastCalledWith(expect.stringMatching(/^Hi Brother Smith! /))
    );

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById(Dom.TEXTING_POPOVER_ID)).toBeNull();
    button.click();
    await waitForElement(`#${Dom.TEXTING_POPOVER_ID}`);
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(document.getElementById(Dom.TEXTING_POPOVER_ID)).toBeNull();
  });

  it('removes everything on teardown and stops reacting to the page', async () => {
    page.storage.store[Constants.TITHING_SETTINGS_KEY] = { textingMethod: 'copy' };
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    (await waitForElement<HTMLButtonElement>(`td[${Dom.TEXTING_COLUMN_ATTR}] button`)).click();
    await waitForElement(`#${Dom.TEXTING_POPOVER_ID}`);

    stop();
    stop = () => {};
    expect(document.getElementById(Dom.TEXTING_POPOVER_ID)).toBeNull();
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);

    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    page.storage.emitChange(Constants.TITHING_SETTINGS_KEY, { unitNumber: '12345' });
    await settle(Constants.TITHING_STATE_POLL_MS + Constants.TEXTING_RENDER_DEBOUNCE_MS * 2);
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
    expect(browser.runtime.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('re-renders after React replaces the table body', async () => {
    const table = mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    await waitForElement(`td[${Dom.TEXTING_COLUMN_ATTR}] button`);

    const fresh = mountDeclarationTable(ROWS).tBodies[0];
    addNextData(99999, 12345);
    expect(table.isConnected).toBe(false);
    await waitForAssertion(() =>
      expect(fresh.querySelectorAll(`td[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(3)
    );
  });

  it('warns once and adds nothing when the table layout changed', async () => {
    mountDeclarationTable(
      ROWS,
      DECLARATION_HEADERS.filter((label) => label !== 'Non')
    );
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    await expectLayoutWarningOnly();
  });

  it('asks for the unit number when it cannot be found', async () => {
    mountDeclarationTable(ROWS);
    stop = runTithingDeclarationText();
    await waitForAssertion(() =>
      expect(document.body.textContent).toContain(Constants.TITHING_UNIT_TOAST)
    );
    expect(document.querySelectorAll(`[${Dom.TEXTING_COLUMN_ATTR}]`)).toHaveLength(0);
  });

  it('warns when the Church Directory is signed out', async () => {
    vi.spyOn(browser.runtime, 'sendMessage').mockResolvedValue({
      ok: false,
      reason: 'signedOut',
    } as never);
    mountDeclarationTable(ROWS);
    addNextData(99999, 12345);
    stop = runTithingDeclarationText();
    await waitForAssertion(() =>
      expect(document.body.textContent).toContain(Constants.TITHING_DIRECTORY_SIGNED_OUT_TOAST)
    );
    await waitForAssertion(() =>
      expect(textCell(0)?.textContent).toBe(Constants.TEXTING_NO_NUMBER_LABEL)
    );
  });

  describe('live updates', () => {
    it('picks up a unit number saved in the popup after warning that it is missing', async () => {
      mountDeclarationTable(ROWS);
      stop = runTithingDeclarationText();
      await waitForAssertion(() =>
        expect(document.body.textContent).toContain(Constants.TITHING_UNIT_TOAST)
      );
      expect(textCell(0)).toBeUndefined();

      page.storage.emitChange(Constants.TITHING_SETTINGS_KEY, {
        unitNumber: '12345',
        textingMethod: 'sms',
      });
      (await firstButton()).click();

      // No org ID without page data, so rows match the Directory by name and gender is unknown
      expect(fetch).not.toHaveBeenCalled();
      expect(browser.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({ unitNumber: '12345' })
      );
      expect(page.openedLinks[0]).toMatch(/^sms:\+15555550101\?body=Hi%20John!/);
      expect(textCell(1)?.textContent).toBe('');
    });

    it('uses a template and options saved in the popup for the next text', async () => {
      mountDeclarationTable(ROWS);
      addNextData(99999, 12345);
      stop = runTithingDeclarationText();
      const button = await firstButton();

      page.storage.emitChange(Constants.TITHING_SETTINGS_KEY, {
        template: 'Hello {firstName}, see you in {year}',
        greetingStyle: 'firstName',
        textingMethod: 'sms',
      });
      await settle();
      button.click();

      const year = new Date().getFullYear();
      expect(page.writeText).toHaveBeenCalledWith(`Hello John, see you in ${year}`);
      expect(page.openedLinks).toEqual([
        `sms:+15555550101?body=${encodeURIComponent(`Hello John, see you in ${year}`)}`,
      ]);
    });

    it('shows texted marks added or removed in another tab', async () => {
      mountDeclarationTable(ROWS);
      addNextData(99999, 12345);
      stop = runTithingDeclarationText();
      await firstButton();

      const key = await hashLogKey('12345', 'member-uuid-1');
      page.storage.emitChange(Constants.TITHING_LOG_KEY, { [key]: new Date().toISOString() });
      await waitForAssertion(() =>
        expect(textCell(0)?.getAttribute(Dom.TEXTING_STATE_ATTR)).toBe(Dom.TEXTING_TEXTED_STATE)
      );

      page.storage.emitChange(Constants.TITHING_LOG_KEY, {});
      await waitForAssertion(() =>
        expect(textCell(0)?.textContent).toBe(Constants.TEXTING_BUTTON_LABEL)
      );
    });

    it('retries the Church Directory when the tab is shown again after a failure', async () => {
      vi.mocked(browser.runtime.sendMessage).mockResolvedValueOnce({
        ok: false,
        reason: 'signedOut',
      } as never);
      mountDeclarationTable(ROWS);
      addNextData(99999, 12345);
      stop = runTithingDeclarationText();
      await waitForAssertion(() =>
        expect(textCell(0)?.textContent).toBe(Constants.TEXTING_NO_NUMBER_LABEL)
      );

      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      expect((await firstButton()).textContent).toBe(Constants.TEXTING_BUTTON_LABEL);
      expect(browser.runtime.sendMessage).toHaveBeenCalledTimes(2);
    });

    it('loads declarations again when the declaration year changes', async () => {
      window.history.replaceState({}, '', '/tithing-declaration?declarationYear=2025');
      mountDeclarationTable(ROWS);
      addNextData(99999, 12345);
      stop = runTithingDeclarationText();
      await firstButton();
      expect(requestedYears()).toEqual([2025]);

      // LCR re-renders the table for the newly chosen year
      window.history.replaceState({}, '', '/tithing-declaration?declarationYear=2026');
      mountDeclarationTable(ROWS);
      addNextData(99999, 12345);
      await waitForAssertion(() => expect(requestedYears()).toEqual([2025, 2026]));
      await firstButton();
      expect(browser.runtime.sendMessage).toHaveBeenCalledTimes(1);
    });
  });
});
