/**
 * Utility re-exports and small shared helpers for the Tithing Declaration Texts action.
 */

import { Constants, Regex } from './types';

export * from '@/utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Writes a diagnostic line to the console. Callers must never pass member data.
 *
 * @param message - Diagnostic text without names, numbers, or IDs.
 */
export function logTithingMessage(message: string): void {
  console.info(`${Constants.TITHING_LOG_PREFIX} ${message}`);
}

/**
 * Builds a comparable key from a name by lowercasing and removing spaces and punctuation.
 *
 * @param name - Name in any format.
 * @returns Normalized key, or an empty string.
 */
export function toNameKey(name: string | null | undefined): string {
  return (name || '').toLowerCase().replace(Regex.NAME_KEY_STRIP, '');
}

/**
 * Returns the first whitespace-separated token of a string.
 *
 * @param value - Text such as "John Michael".
 * @returns First token ("John"), or an empty string.
 */
export function firstToken(value: string | null | undefined): string {
  return (value || '').trim().split(Regex.WHITESPACE)[0] || '';
}
