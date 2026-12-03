/**
 * Remembers which households were texted. Keys are SHA-256 hashes of unit and member UUID, so
 * no member IDs are stored. In yearly mode marks older than the last reset date are ignored and
 * pruned; in page-reload mode marks live only in memory.
 */

import { browser } from 'wxt/browser';
import { Constants, Types } from './types';
import { isPlainRecord } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Returns the most recent yearly reset at or before now. A Feb 29 reset falls on Feb 28 in
 * years without one.
 *
 * @param now - Current time.
 * @param month - Reset month (1-12).
 * @param day - Reset day of month.
 * @returns Start of the current texting cycle.
 */
export function computeResetBoundary(now: Date, month: number, day: number): Date {
  const thisYear = buildResetDate(now.getFullYear(), month, day);
  return thisYear.getTime() <= now.getTime()
    ? thisYear
    : buildResetDate(now.getFullYear() - 1, month, day);
}

/**
 * Hashes a unit number and member UUID into a texted-log key.
 *
 * @param unitNumber - Church unit number.
 * @param uuid - Member UUID.
 * @returns Hex-encoded SHA-256 digest.
 */
export async function hashLogKey(unitNumber: string, uuid: string): Promise<string> {
  const input = new TextEncoder().encode(
    `${unitNumber}${Constants.TITHING_LOG_KEY_SEPARATOR}${uuid}`
  );
  const digest = await crypto.subtle.digest(Constants.TITHING_HASH_ALGORITHM, input);
  return Array.from(new Uint8Array(digest))
    .map((byte) =>
      byte.toString(Constants.TITHING_HEX_RADIX).padStart(Constants.TITHING_HEX_BYTE_WIDTH, '0')
    )
    .join('');
}

/**
 * Loads the texted marks in effect for the current cycle.
 *
 * @param settings - Current settings (reset mode and date).
 * @param now - Current time.
 * @returns Texted marks; empty in page-reload mode.
 */
export async function loadTextedLog(
  settings: Types.TithingTextSettings,
  now: Date = new Date()
): Promise<Types.TextedLog> {
  if (settings.resetMode !== 'annual') return {};
  return pruneLog(await readStoredLog(), settings, now);
}

/**
 * Records a texted mark and returns the updated marks. Yearly mode merges with storage (so
 * other open tabs are kept) and prunes old marks; page-reload mode only updates memory.
 *
 * @param log - Marks currently in effect.
 * @param key - Hashed household key.
 * @param settings - Current settings.
 * @param now - Time of the text.
 * @returns Updated marks.
 */
export async function recordTexted(
  log: Types.TextedLog,
  key: string,
  settings: Types.TithingTextSettings,
  now: Date = new Date()
): Promise<Types.TextedLog> {
  const stamp = now.toISOString();
  return updateTextedLog(log, settings, now, (marks) => ({ ...marks, [key]: stamp }));
}

/**
 * Removes one household's texted mark and returns the updated marks. Yearly mode saves the
 * change (keeping other tabs' marks); page-reload mode only updates memory.
 *
 * @param log - Marks currently in effect.
 * @param key - Hashed household key.
 * @param settings - Current settings.
 * @param now - Current time (for pruning old marks).
 * @returns Updated marks.
 */
export async function removeTexted(
  log: Types.TextedLog,
  key: string,
  settings: Types.TithingTextSettings,
  now: Date = new Date()
): Promise<Types.TextedLog> {
  return updateTextedLog(log, settings, now, (marks) =>
    Object.fromEntries(Object.entries(marks).filter(([markKey]) => markKey !== key))
  );
}

/**
 * Deletes every stored texted mark.
 *
 * @returns Promise resolving to true when cleared.
 */
export async function clearTextedLog(): Promise<boolean> {
  try {
    await browser.storage.local.remove(Constants.TITHING_LOG_KEY);
    return true;
  } catch (err) {
    console.error('LCR Tools: Failed to clear texted marks:', err);
    return false;
  }
}

/**
 * Keeps only well-formed marks made since the last reset.
 *
 * @param raw - Stored value.
 * @param settings - Current settings.
 * @param now - Current time.
 * @returns Marks in effect.
 */
export function pruneLog(
  raw: unknown,
  settings: Types.TithingTextSettings,
  now: Date = new Date()
): Types.TextedLog {
  if (!isPlainRecord(raw)) return {};
  const boundary = computeResetBoundary(now, settings.resetMonth, settings.resetDay).getTime();
  const kept: Types.TextedLog = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== 'string') continue;
    const time = new Date(value).getTime();
    if (!Number.isNaN(time) && time >= boundary) kept[key] = value;
  }
  return kept;
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Applies a change to the marks; yearly mode merges with storage first and saves the result. */
async function updateTextedLog(
  log: Types.TextedLog,
  settings: Types.TithingTextSettings,
  now: Date,
  change: Types.TextedLogChange
): Promise<Types.TextedLog> {
  if (settings.resetMode !== 'annual') return change({ ...log });

  const stored = pruneLog(await readStoredLog(), settings, now);
  const updated = pruneLog(change({ ...stored, ...log }), settings, now);
  try {
    await browser.storage.local.set({ [Constants.TITHING_LOG_KEY]: updated });
  } catch (err) {
    console.error('LCR Tools: Failed to save texted marks:', err);
  }
  return updated;
}

/** Builds a local-midnight reset date, clamping the day to the month's length. */
function buildResetDate(year: number, month: number, day: number): Date {
  const daysInMonth = new Date(year, month, 0).getDate();
  return new Date(year, month - 1, Math.min(day, daysInMonth));
}

/** Reads the raw stored marks, or an empty object when storage is unavailable. */
async function readStoredLog(): Promise<unknown> {
  if (!browser?.storage?.local) return {};
  try {
    const result = await browser.storage.local.get(Constants.TITHING_LOG_KEY);
    return result[Constants.TITHING_LOG_KEY] ?? {};
  } catch {
    return {};
  }
}
