/**
 * Decides what each declaration row's Text cell shows: matches the row to LCR declaration
 * data and a Church Directory contact, then picks who receives the text.
 * Anything other than one unambiguous match means no button.
 */

import { isDeclaredStatus } from './declarationDataHelper';
import { Constants, Regex, Types } from './types';
import { firstToken, parseFullName, toNameKey } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Builds UUID, household, and name lookups over Directory contacts.
 *
 * @param contacts - Contacts returned by the background proxy.
 * @returns Lookup tables.
 */
export function buildContactIndex(contacts: Types.DirectoryContact[]): Types.ContactIndex {
  const index: Types.ContactIndex = {
    byUuid: new Map(),
    byHousehold: new Map(),
    byName: new Map(),
    bySurnameGiven: new Map(),
  };
  for (const contact of contacts) {
    index.byUuid.set(contact.uuid, contact);
    addToGroup(index.byHousehold, contact.householdUuid, contact);
    const nameKeys = new Set([
      toNameKey(contact.name),
      toNameKey(contact.surname + contact.givenName),
    ]);
    nameKeys.forEach((key) => addToGroup(index.byName, key, contact));
    addToGroup(index.bySurnameGiven, surnameGivenKey(contact.surname, contact.givenName), contact);
  }
  return index;
}

/**
 * Decides the Text cell for one row.
 *
 * @param row - Facts read from the row.
 * @param data - Loaded declarations and contacts.
 * @returns The cell decision.
 */
export function decideRow(row: Types.RowInfo, data: Types.MatchData): Types.RowDecision {
  if (row.declared) return { kind: 'done' };
  if (data.loading) return { kind: 'loading' };
  if (!data.contacts) return unavailable(Constants.TITHING_REASON_DIRECTORY_UNAVAILABLE);

  const contacts = data.contacts;
  const declarations = data.declarations;
  const genderOf = (uuid: string): string | null => declarations?.byUuid.get(uuid)?.gender ?? null;

  // Tier A: exact UUID match through LCR declaration data
  const record = declarations ? findDeclarationRecord(row, declarations) : null;
  if (record) {
    if (isDeclaredStatus(record.status)) return unavailable(Constants.TITHING_REASON_DISAGREE);
    const contact =
      contacts.byUuid.get(record.uuId) ||
      (record.hohUuId ? contacts.byUuid.get(record.hohUuId) : undefined);
    if (!contact) return unavailable(Constants.TITHING_REASON_NOT_IN_DIRECTORY);
    return pickRecipient(contact, contacts, genderOf);
  }

  // Tier B: unique Directory name match
  const contact = findContactByName(row.nameText, contacts);
  if (!contact) return unavailable(Constants.TITHING_REASON_NO_MATCH);
  return pickRecipient(contact, contacts, genderOf);
}

/**
 * Chooses who receives the text: the member's own phone, otherwise another head of the same
 * household with a phone.
 *
 * @param contact - Directory contact matched to the row.
 * @param contacts - All contact lookups.
 * @param genderOf - Returns the LCR gender code for a member UUID, or null.
 * @returns A text decision, or "No number".
 */
export function pickRecipient(
  contact: Types.DirectoryContact,
  contacts: Types.ContactIndex,
  genderOf: (uuid: string) => string | null
): Types.RowDecision {
  const target = contact.phoneDial ? contact : findHouseholdHeadWithPhone(contact, contacts);
  if (!target?.phoneDial) return unavailable(Constants.TITHING_REASON_NO_PHONE);

  const parsed = parseFullName(target.name);
  return {
    kind: 'text',
    rowKey: contact.uuid,
    recipient: {
      uuid: target.uuid,
      phoneDial: target.phoneDial,
      phoneDisplay: target.phoneDisplay || target.phoneDial,
      firstName: firstToken(target.givenName) || firstToken(parsed.firstName),
      lastName: target.surname || parsed.lastName,
      gender: genderOf(target.uuid),
    },
  };
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds an unavailable decision with a tooltip reason. */
function unavailable(reason: string): Types.UnavailableDecision {
  return { kind: 'unavailable', reason };
}

/** Appends a value to a keyed group, skipping empty keys. */
function addToGroup<T>(map: Map<string, T[]>, key: string, value: T): void {
  if (!key) return;
  const group = map.get(key);
  if (group) group.push(value);
  else map.set(key, [value]);
}

/** Builds the surname plus first given name key. */
function surnameGivenKey(surname: string, givenNames: string): string {
  const surnameKey = toNameKey(surname);
  const givenKey = toNameKey(firstToken(givenNames));
  return surnameKey && givenKey ? surnameKey + givenKey : '';
}

/** Returns the single candidate, or the single head among several, otherwise null. */
function pickUnique<T>(candidates: T[] | undefined, isHead: (item: T) => boolean): T | null {
  if (!candidates?.length) return null;
  if (candidates.length === 1) return candidates[0];
  const heads = candidates.filter(isHead);
  return heads.length === 1 ? heads[0] : null;
}

/** Finds the row's declaration record by participant ID, then by unique name. */
function findDeclarationRecord(
  row: Types.RowInfo,
  declarations: Types.DeclarationIndex
): Types.DeclarationRecord | null {
  const byId = row.participantId ? declarations.byParticipantId.get(row.participantId) : undefined;
  if (byId) return byId;
  return pickUnique(
    declarations.byName.get(toNameKey(row.nameText)),
    (record) => record.hohUuId === record.uuId
  );
}

/** Finds a unique Directory contact by full name, then by surname plus first given name. */
function findContactByName(
  nameText: string,
  contacts: Types.ContactIndex
): Types.DirectoryContact | null {
  const isHead = (contact: Types.DirectoryContact): boolean => contact.head;
  const exact = pickUnique(contacts.byName.get(toNameKey(nameText)), isHead);
  if (exact) return exact;

  const match = nameText.match(Regex.LAST_FIRST_NAME);
  if (!match) return null;
  return pickUnique(contacts.bySurnameGiven.get(surnameGivenKey(match[1], match[2])), isHead);
}

/** Returns another head of the contact's household who has a phone, sorted by name. */
function findHouseholdHeadWithPhone(
  contact: Types.DirectoryContact,
  contacts: Types.ContactIndex
): Types.DirectoryContact | null {
  const heads = (contacts.byHousehold.get(contact.householdUuid) || [])
    .filter((member) => member.head && member.uuid !== contact.uuid && member.phoneDial)
    .sort((a, b) => a.name.localeCompare(b.name));
  return heads[0] || null;
}
