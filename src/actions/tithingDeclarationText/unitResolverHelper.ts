/**
 * Resolves the LCR Finance org ID and Church unit number for the current page.
 * The page's server-rendered data holds zero placeholders, so the real values are read from
 * the page's own same-origin endpoints, with the settings unit number as a last resort.
 */

import { Constants, Dom, Regex, Types } from './types';
import { fetchSessionJson, isPlainRecord, readText } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Resolves the org and unit, trying in order: Next.js page data (ignored when zero), the
 * page's own endpoints (accepted only when they agree on exactly one org/unit pair), and the
 * unit number saved in settings (paired with the org ID from the page's menu URL when present).
 *
 * @param settings - Current settings (for the fallback unit number).
 * @param env - Document, performance entries, and fetch (injectable for tests).
 * @returns Resolved unit context, or null when no unit number is available.
 */
export async function resolveUnitContext(
  settings: Types.TithingTextSettings,
  env: Types.UnitResolverEnvironment = defaultEnvironment()
): Promise<Types.UnitContext | null> {
  // Step 1: Next.js page data (server-rendered; only trusted when non-zero)
  const nextDataPair = readNextDataPair(env.doc);
  if (nextDataPair) return toContext(nextDataPair, 'nextData');

  // Step 2: The page's own endpoints, re-read from the same origin
  const urls = findResourceUrls(env.performance, Regex.UNIT_ENDPOINT_PATH);
  const pairs = await collectEndpointPairs(urls, env.fetchImpl);
  if (pairs.length === 1) return toContext(pairs[0], 'pageApi');

  // Step 3: Unit number typed into settings, with the org ID from the menu URL when present
  if (!settings.unitNumber) return null;
  return {
    orgId: findMenuOrgId(env.performance),
    unitNumber: settings.unitNumber,
    source: 'settings',
  };
}

/**
 * Collects every distinct org/unit pair found anywhere in a JSON value.
 *
 * @param value - Parsed JSON value.
 * @returns Distinct pairs with positive org and unit numbers.
 */
export function findUnitPairs(value: unknown): Types.UnitPair[] {
  const found = new Map<string, Types.UnitPair>();
  walkForPairs(value, 0, found);
  return Array.from(found.values());
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Returns the live page environment. */
function defaultEnvironment(): Types.UnitResolverEnvironment {
  return { doc: document, performance: window.performance, fetchImpl: fetch.bind(window) };
}

/** Converts a pair to a unit context. */
function toContext(pair: Types.UnitPair, source: Types.UnitSource): Types.UnitContext {
  return { orgId: pair.orgId, unitNumber: String(pair.unitNumber), source };
}

/** Reads a non-zero org/unit pair from the Next.js page data script. */
function readNextDataPair(doc: Document): Types.UnitPair | null {
  const text = doc.getElementById(Dom.TITHING_NEXT_DATA_ID)?.textContent;
  if (!text) return null;
  try {
    const pairs = findUnitPairs(JSON.parse(text));
    return pairs.length === 1 ? pairs[0] : null;
  } catch {
    return null;
  }
}

/** Returns distinct same-origin resource URLs whose path matches a pattern. */
function findResourceUrls(source: Types.ResourceEntrySource, pattern: RegExp): string[] {
  const urls = new Set<string>();
  for (const entry of safeEntries(source)) {
    try {
      const url = new URL(entry.name);
      if (url.origin === window.location.origin && pattern.test(url.pathname)) urls.add(url.href);
    } catch {
      // Ignore malformed resource names
    }
  }
  return Array.from(urls);
}

/** Reads resource timing entries, tolerating environments without them. */
function safeEntries(source: Types.ResourceEntrySource): Types.ResourceEntry[] {
  try {
    return source.getEntriesByType('resource');
  } catch {
    return [];
  }
}

/** Re-reads page endpoints and returns the distinct org/unit pairs they contain. */
async function collectEndpointPairs(
  urls: string[],
  fetchImpl: typeof fetch
): Promise<Types.UnitPair[]> {
  const found = new Map<string, Types.UnitPair>();
  for (const url of urls) {
    // An endpoint that fails or is not JSON comes back null and contributes nothing
    const json = await fetchSessionJson<unknown>(url, fetchImpl, false);
    for (const pair of findUnitPairs(json)) found.set(`${pair.orgId}:${pair.unitNumber}`, pair);
  }
  return Array.from(found.values());
}

/** Finds the org ID in the page's menu endpoint URL, or null. */
function findMenuOrgId(source: Types.ResourceEntrySource): number | null {
  for (const entry of safeEntries(source)) {
    const match = entry.name.match(Regex.MENU_ORG_PATH);
    if (match?.[1] && Regex.POSITIVE_DIGITS.test(match[1])) return Number(match[1]);
  }
  return null;
}

/** Recursively records objects that carry both a positive orgId and unitNumber. */
function walkForPairs(value: unknown, depth: number, found: Map<string, Types.UnitPair>): void {
  if (depth > Constants.TITHING_UNIT_SEARCH_MAX_DEPTH) return;
  if (Array.isArray(value)) {
    value.forEach((item) => walkForPairs(item, depth + 1, found));
    return;
  }
  if (!isPlainRecord(value)) return;

  const orgId = readText(value.orgId);
  const unitNumber = readText(value.unitNumber);
  if (Regex.POSITIVE_DIGITS.test(orgId) && Regex.POSITIVE_DIGITS.test(unitNumber)) {
    found.set(`${orgId}:${unitNumber}`, { orgId: Number(orgId), unitNumber: Number(unitNumber) });
  }
  Object.values(value).forEach((child) => walkForPairs(child, depth + 1, found));
}
