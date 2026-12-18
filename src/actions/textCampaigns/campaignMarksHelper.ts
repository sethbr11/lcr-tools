/**
 * Remembers who was texted for each campaign. Marks are keyed by salted SHA-256 hashes of the
 * phone number (and of the number plus the person's name), so the same member counts as texted
 * on every page that shows their number, and no names or numbers are stored.
 */

import { Constants, Regex, Types } from './types';
import {
  firstToken,
  isPlainRecord,
  readLocalValue,
  sha256Hex,
  toNameKey,
  writeLocalValue,
} from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Reduces a phone number to the digits that identify it, dropping a US country code so
 * "+1 555-555-0101" and "(555) 555-0101" match.
 *
 * @param phone - Number as shown.
 * @returns Digits only, or an empty string.
 */
export function toPhoneKey(phone: string): string {
  return phone.replace(Regex.CAMPAIGN_NON_DIGITS, '').replace(Regex.CAMPAIGN_US_COUNTRY_PREFIX, '');
}

/**
 * Builds the key that tells people sharing a number apart.
 *
 * @param firstName - Given names.
 * @param lastName - Surname.
 * @returns Normalized surname plus first given name.
 */
export function toPersonKey(firstName: string, lastName: string): string {
  return [toNameKey(lastName), toNameKey(firstToken(firstName))].join(
    Constants.CAMPAIGN_KEY_SEPARATOR
  );
}

/**
 * Hashes a row's phone and person keys with the campaign's salt.
 *
 * @param salt - Campaign salt.
 * @param phoneKey - Phone digits.
 * @param personKey - Person key.
 * @returns Hashed keys.
 */
export async function hashMarkKeys(
  salt: string,
  phoneKey: string,
  personKey: string
): Promise<Types.MarkKeys> {
  const separator = Constants.CAMPAIGN_KEY_SEPARATOR;
  const [phoneHash, personHash] = await Promise.all([
    sha256Hex([salt, phoneKey].join(separator)),
    sha256Hex([salt, phoneKey, personKey].join(separator)),
  ]);
  return { phoneHash, personHash };
}

/**
 * Looks up a row's texted state, including texts to other people at the same number.
 *
 * @param marks - Marks of the selected campaign.
 * @param keys - The row's hashed keys.
 * @returns When this person, and anyone else at the number, was last texted.
 */
export function lookupMark(marks: Types.PhoneMarks, keys: Types.MarkKeys): Types.MarkLookup {
  const people = marks[keys.phoneHash] ?? {};
  const others = Object.entries(people)
    .filter(([personHash]) => personHash !== keys.personHash)
    .map(([, textedAt]) => textedAt)
    .sort();
  return {
    textedAt: people[keys.personHash] ?? null,
    numberTextedAt: others[others.length - 1] ?? null,
  };
}

/**
 * Picks one campaign's marks out of a stored value.
 *
 * @param raw - Value stored under the marks key.
 * @param campaignId - Campaign ID.
 * @returns That campaign's valid marks.
 */
export function pickCampaignMarks(raw: unknown, campaignId: string): Types.PhoneMarks {
  return normalizeCampaignMarks(raw)[campaignId] ?? {};
}

/**
 * Loads one campaign's marks.
 *
 * @param campaignId - Campaign ID.
 * @returns That campaign's marks.
 */
export async function loadCampaignMarks(campaignId: string): Promise<Types.PhoneMarks> {
  return pickCampaignMarks(await readLocalValue(Constants.CAMPAIGN_MARKS_KEY), campaignId);
}

/**
 * Records that a person was texted. Reads storage first so marks from other tabs are kept.
 *
 * @param campaignId - Campaign ID.
 * @param keys - The person's hashed keys.
 * @param now - Time of the text.
 * @returns The campaign's updated marks.
 */
export async function recordCampaignMark(
  campaignId: string,
  keys: Types.MarkKeys,
  now: Date = new Date()
): Promise<Types.PhoneMarks> {
  const stamp = now.toISOString();
  return updateCampaignMarks(campaignId, (marks) => ({
    ...marks,
    [keys.phoneHash]: { ...marks[keys.phoneHash], [keys.personHash]: stamp },
  }));
}

/**
 * Removes one person's texted mark.
 *
 * @param campaignId - Campaign ID.
 * @param keys - The person's hashed keys.
 * @returns The campaign's updated marks.
 */
export async function removeCampaignMark(
  campaignId: string,
  keys: Types.MarkKeys
): Promise<Types.PhoneMarks> {
  return updateCampaignMarks(campaignId, (marks) => {
    const people = Object.entries(marks[keys.phoneHash] ?? {}).filter(
      ([personHash]) => personHash !== keys.personHash
    );
    return { ...marks, [keys.phoneHash]: Object.fromEntries(people) };
  });
}

/**
 * Forgets every mark of a campaign (used by Reset marks and when a campaign is deleted).
 *
 * @param campaignId - Campaign ID.
 * @returns Promise resolving to true when saved.
 */
export async function clearCampaignMarks(campaignId: string): Promise<boolean> {
  const all = normalizeCampaignMarks(await readLocalValue(Constants.CAMPAIGN_MARKS_KEY));
  if (!all[campaignId]) return true;
  const kept = Object.fromEntries(Object.entries(all).filter(([id]) => id !== campaignId));
  return writeLocalValue(Constants.CAMPAIGN_MARKS_KEY, kept);
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Applies a change to one campaign's stored marks, drops empty numbers, and saves. */
async function updateCampaignMarks(
  campaignId: string,
  change: Types.PhoneMarksChange
): Promise<Types.PhoneMarks> {
  const all = normalizeCampaignMarks(await readLocalValue(Constants.CAMPAIGN_MARKS_KEY));
  const updated = Object.fromEntries(
    Object.entries(change(all[campaignId] ?? {})).filter(
      ([, people]) => Object.keys(people).length > 0
    )
  );
  await writeLocalValue(Constants.CAMPAIGN_MARKS_KEY, { ...all, [campaignId]: updated });
  return updated;
}

/** Keeps only well-formed marks: campaign ID to phone hash to person hash to time. */
function normalizeCampaignMarks(raw: unknown): Types.CampaignMarks {
  if (!isPlainRecord(raw)) return {};
  const result: Types.CampaignMarks = {};
  for (const [campaignId, phones] of Object.entries(raw)) {
    if (!isPlainRecord(phones)) continue;
    const phoneMarks: Types.PhoneMarks = {};
    for (const [phoneHash, people] of Object.entries(phones)) {
      if (!isPlainRecord(people)) continue;
      const kept = Object.entries(people).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string'
      );
      if (kept.length > 0) phoneMarks[phoneHash] = Object.fromEntries(kept);
    }
    result[campaignId] = phoneMarks;
  }
  return result;
}
