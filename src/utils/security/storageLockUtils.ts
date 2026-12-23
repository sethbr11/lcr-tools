/**
 * Serialized read-modify-write updates of extension local storage, so two clicks or two tabs
 * never save over each other's changes.
 */

import { readLocalValueOrThrow, writeLocalValue } from './storageUtils';
import { Constants, Types } from '../types';

/** Tail of each lock's task queue, used when the Web Locks API is unavailable. */
const localLockQueues = new Map<string, Promise<void>>();

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Runs a read-modify-write task so no other task with the same lock name runs at the same time.
 * Uses the Web Locks API, which also serializes tabs on the same site, and falls back to a
 * queue within this page when it is unavailable. Waiting for a Web Lock gives up after
 * Constants.STORAGE_LOCK_TIMEOUT_MS, so a lock that is never released cannot hang saves.
 *
 * @param name - Lock name shared by every task that updates the same storage keys.
 * @param task - Task to run while holding the lock.
 * @returns The task's result.
 * @throws When the lock could not be taken in time, or when the task throws.
 */
export async function withStorageLock<T>(name: string, task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    // Safari 15.4 has Web Locks but not AbortSignal.timeout; it then waits without a limit
    if (typeof AbortSignal.timeout !== 'function') return navigator.locks.request(name, task);
    const signal = AbortSignal.timeout(Constants.STORAGE_LOCK_TIMEOUT_MS);
    return navigator.locks.request(name, { signal }, task);
  }
  const previous = localLockQueues.get(name) ?? Promise.resolve();
  const run = previous.then(task, task);
  const settled = run.then(
    () => undefined,
    () => undefined
  );
  localLockQueues.set(name, settled);
  void settled.then(() => {
    if (localLockQueues.get(name) === settled) localLockQueues.delete(name);
  });
  return run;
}

/**
 * Reads one key under a lock, applies a change, and saves the result. A failed read or a lock
 * that cannot be taken stops before writing, so saved data is never replaced by an empty value.
 *
 * @param lockName - Lock shared by every update of this key.
 * @param key - Storage key.
 * @param normalize - Validates the stored value (and the changed value before it is saved).
 * @param change - Returns the updated value.
 * @returns The saved value, or null when nothing was saved.
 */
export async function updateLocalValue<T>(
  lockName: string,
  key: string,
  normalize: Types.StoredValueNormalizer<T>,
  change: Types.StoredValueChange<T>
): Promise<T | null> {
  try {
    return await withStorageLock(lockName, async () => {
      const updated = normalize(change(normalize(await readLocalValueOrThrow(key))));
      return (await writeLocalValue(key, updated)) ? updated : null;
    });
  } catch (err) {
    console.error(`LCR Tools: Failed to update ${key}:`, err);
    return null;
  }
}
