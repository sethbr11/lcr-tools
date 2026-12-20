import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Constants } from '@/types';
import { updateLocalValue, withStorageLock } from '@/utils/security/storageLockUtils';

/** Synthetic normalizer: keeps numbers, treats anything else as zero. */
const toCount = (raw: unknown): number => (typeof raw === 'number' ? raw : 0);

describe('storageLockUtils', () => {
  let memoryStorage: Record<string, unknown> = {};

  beforeEach(() => {
    memoryStorage = {};
    vi.spyOn(chrome.storage.local, 'get').mockImplementation(async (key) => {
      const k = typeof key === 'string' ? key : String(key);
      return { [k]: memoryStorage[k] };
    });
    vi.spyOn(chrome.storage.local, 'set').mockImplementation(async (items) => {
      Object.assign(memoryStorage, items);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'locks');
  });

  it('runs tasks with the same lock name one at a time, even after one fails', async () => {
    const order: string[] = [];
    const slow = withStorageLock('lock-a', async () => {
      order.push('slow start');
      await new Promise((resolve) => setTimeout(resolve, 10));
      order.push('slow end');
      throw new Error('task failed');
    });
    const next = withStorageLock('lock-a', async () => {
      order.push('next');
      return 2;
    });
    await expect(slow).rejects.toThrow('task failed');
    expect(await next).toBe(2);
    expect(order).toEqual(['slow start', 'slow end', 'next']);
  });

  it('uses the Web Locks API with a time limit when the browser has it', async () => {
    const request = vi.fn((_name: string, _options: LockOptions, task: () => Promise<number>) =>
      task()
    );
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
    expect(await withStorageLock('lock-b', async () => 3)).toBe(3);
    expect(request).toHaveBeenCalledWith(
      'lock-b',
      { signal: expect.any(AbortSignal) },
      expect.any(Function)
    );
  });

  it('reads, changes, and saves a value under the lock', async () => {
    memoryStorage.lcr_test_count = 4;
    expect(await updateLocalValue('lock-c', 'lcr_test_count', toCount, (n) => n + 1)).toBe(5);
    expect(memoryStorage.lcr_test_count).toBe(5);
  });

  it('never writes when the read fails', async () => {
    vi.spyOn(chrome.storage.local, 'get').mockRejectedValue(new Error('boom'));
    const set = vi.spyOn(chrome.storage.local, 'set');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await updateLocalValue('lock-d', 'lcr_test_count', toCount, (n) => n + 1)).toBeNull();
    expect(set).not.toHaveBeenCalled();
  });

  it('gives up without writing when the lock is never released', async () => {
    const abort = new DOMException('The lock request was aborted.', 'AbortError');
    const request = vi.fn(() => Promise.reject(abort));
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
    const set = vi.spyOn(chrome.storage.local, 'set');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await updateLocalValue('lock-e', 'lcr_test_count', toCount, (n) => n + 1)).toBeNull();
    expect(set).not.toHaveBeenCalled();
    expect(Constants.STORAGE_LOCK_TIMEOUT_MS).toBeGreaterThan(0);
  });
});
