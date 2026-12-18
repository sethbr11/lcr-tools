import { vi } from 'vitest';
import { browser } from 'wxt/browser';

/* ==========================================================================
   TESTING FUNCTIONS
   ========================================================================== */

/** In-memory extension storage and a way to fire storage changes. */
export interface MockStorage {
  /** Values saved in browser.storage.local. */
  store: Record<string, unknown>;
  /** Saves a value and fires storage.onChanged listeners, as another tab would. */
  emitChange: (key: string, newValue: unknown) => void;
}

/** Links opened by texting features and clipboard writes. */
export interface MockSmsAndClipboard {
  /** Every link opened through an anchor click (sms: links). */
  openedLinks: string[];
  /** Clipboard writes. */
  writeText: ReturnType<typeof vi.fn>;
}

/**
 * Backs browser.storage.local with an in-memory object and adds a controllable onChanged.
 *
 * @returns The store and a function that fires onChanged listeners.
 */
export function mockExtensionStorage(): MockStorage {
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

/**
 * Records links opened through anchor clicks (how sms: links open) and mocks the clipboard.
 *
 * @returns Opened links and the clipboard mock.
 */
export function mockSmsAndClipboard(): MockSmsAndClipboard {
  const openedLinks: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    openedLinks.push(this.href);
  });
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return { openedLinks, writeText };
}
