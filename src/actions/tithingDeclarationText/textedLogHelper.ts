/**
 * Remembers which households were texted. Keys are SHA-256 hashes of unit and member UUID, so
 * no member IDs are stored. In yearly mode marks older than the last reset date are ignored and
 * pruned; in page-reload mode marks live only in memory.
 */

import { Constants, Types } from './types';
import {
  isPlainRecord,
  readLocalValue,
  removeLocalValue,
  sha256Hex,
  updateLocalValue,
} from './utils';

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
  return sha256Hex(`${unitNumber}${Constants.TITHING_LOG_KEY_SEPARATOR}${uuid}`);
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
  return pruneLog(await readLocalValue(Constants.TITHING_LOG_KEY), settings, now);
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
  return removeLocalValue(Constants.TITHING_LOG_KEY);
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

/**
 * Applies a change to the marks. Yearly mode merges with storage under a lock and saves; if that
 * fails, the change applies to this page only and nothing stored is overwritten.
 */
async function updateTextedLog(
  log: Types.TextedLog,
  settings: Types.TithingTextSettings,
  now: Date,
  change: Types.TextedLogChange
): Promise<Types.TextedLog> {
  if (settings.resetMode !== 'annual') return change({ ...log });

  const saved = await updateLocalValue(
    Constants.TITHING_LOG_LOCK,
    Constants.TITHING_LOG_KEY,
    (raw) => pruneLog(raw, settings, now),
    (stored) => change({ ...stored, ...log })
  );
  return saved ?? change({ ...log });
}

/** Builds a local-midnight reset date, clamping the day to the month's length. */
function buildResetDate(year: number, month: number, day: number): Date {
  const daysInMonth = new Date(year, month, 0).getDate();
  return new Date(year, month - 1, Math.min(day, daysInMonth));
}
