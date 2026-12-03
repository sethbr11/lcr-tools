/**
 * Loads declaration records from the LCR Finance GraphQL endpoint (same origin) and indexes them.
 * Every response is trimmed to names, status, gender, and IDs as soon as it is parsed, so
 * donation amounts are never kept even when the page's exact query has to be used.
 */

import { Constants, Regex, Types } from './types';
import { isPlainRecord, readText, toNameKey } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Fetches declaration records for a unit and year. Tries the trimmed query first and falls
 * back to the page's exact query text if the server refuses it.
 *
 * @param unit - Resolved unit; records cannot be loaded without an org ID.
 * @param year - Declaration year.
 * @param fetchImpl - Fetch implementation (injectable for tests).
 * @returns Trimmed records, or null when they could not be loaded.
 */
export async function fetchDeclarationRecords(
  unit: Types.UnitContext,
  year: number,
  fetchImpl: typeof fetch = fetch
): Promise<Types.DeclarationRecord[] | null> {
  if (unit.orgId === null) return null;
  const variables = { orgId: unit.orgId, unitNumber: Number(unit.unitNumber), year };

  for (const query of [Constants.TITHING_TRIMMED_QUERY, Constants.TITHING_EXACT_QUERY]) {
    const details = await postDeclarationQuery(query, variables, fetchImpl);
    if (details) return trimDeclarationDetails(details);
  }
  return null;
}

/**
 * Maps raw declaration details to trimmed records, copying only the allowed fields.
 *
 * @param details - Raw `tithingDeclarationStatus.details` array.
 * @returns Records for every entry that has a member UUID.
 */
export function trimDeclarationDetails(details: unknown[]): Types.DeclarationRecord[] {
  const records: Types.DeclarationRecord[] = [];
  for (const raw of details) {
    if (!isPlainRecord(raw)) continue;
    const uuId = readText(raw.uuId);
    if (!uuId) continue;
    records.push({
      name: readText(raw.name),
      nameSort: readText(raw.nameSort),
      status: readText(raw.status) || null,
      gender: readText(raw.gender) || null,
      participantId: readText(raw.participantId) || null,
      uuId,
      hohUuId: readText(raw.hohUuId) || null,
    });
  }
  return records;
}

/**
 * Builds participant, UUID, and name lookups over declaration records.
 *
 * @param records - Trimmed declaration records.
 * @returns Lookup tables.
 */
export function buildDeclarationIndex(records: Types.DeclarationRecord[]): Types.DeclarationIndex {
  const index: Types.DeclarationIndex = {
    byParticipantId: new Map(),
    byUuid: new Map(),
    byName: new Map(),
  };
  for (const record of records) {
    if (record.participantId) index.byParticipantId.set(record.participantId, record);
    index.byUuid.set(record.uuId, record);
    const keys = new Set([toNameKey(record.name), toNameKey(record.nameSort)]);
    for (const key of keys) {
      if (!key) continue;
      index.byName.set(key, [...(index.byName.get(key) || []), record]);
    }
  }
  return index;
}

/**
 * Returns true when a status code clearly means a declaration was recorded.
 *
 * @param status - Status code from LCR data.
 * @returns Whether the household already declared.
 */
export function isDeclaredStatus(status: string | null): boolean {
  return status !== null && Regex.DECLARED_STATUS.test(status);
}

/**
 * Reads the declaration year from the page URL, defaulting to the current year.
 *
 * @param href - Page URL.
 * @returns Four-digit year.
 */
export function getDeclarationYear(href: string): number {
  try {
    const value = new URL(href).searchParams.get(Constants.TITHING_YEAR_PARAM) || '';
    if (Regex.YEAR_VALUE.test(value)) return Number(value);
  } catch {
    // Fall through to the current year
  }
  return new Date().getFullYear();
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Posts one declaration query and returns the raw details array, or null on any failure. */
async function postDeclarationQuery(
  query: string,
  variables: Record<string, number>,
  fetchImpl: typeof fetch
): Promise<unknown[] | null> {
  try {
    const response = await fetchImpl(
      new URL(Constants.TITHING_GRAPHQL_ENDPOINT, window.location.origin).href,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          operationName: Constants.TITHING_GRAPHQL_OPERATION,
          variables,
          query,
        }),
      }
    );
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    const data = isPlainRecord(payload) ? payload.data : null;
    const status = isPlainRecord(data) ? data.tithingDeclarationStatus : null;
    const details = isPlainRecord(status) ? status.details : null;
    return Array.isArray(details) ? details : null;
  } catch {
    return null;
  }
}
