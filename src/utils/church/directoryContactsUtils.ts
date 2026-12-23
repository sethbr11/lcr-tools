/**
 * Church Directory contact proxy. Content scripts on LCR pages cannot call the Directory API
 * (CORS), so the background script fetches a unit's households with the signed-in session and
 * returns only the minimal contact fields needed to text a member.
 */

import { browser } from 'wxt/browser';
import { isPlainRecord, readText } from '../coreUtils';
import { toDialNumber } from '../texting/smsUtils';
import { Constants, Regex, Types } from '../types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Background `runtime.onMessage` listener answering Directory contacts requests.
 * Ignores unrelated messages, rejects requests that do not come from this extension on an LCR
 * host or that carry a malformed unit number, and otherwise fetches and minimizes the contacts.
 *
 * @param message - Incoming runtime message.
 * @param sender - Sender details supplied by the browser.
 * @param sendResponse - Callback that delivers the response to the requesting content script.
 * @returns True when the response will be sent asynchronously, false otherwise.
 */
export function handleDirectoryContactsMessage(
  message: unknown,
  sender: Types.RuntimeMessageSender,
  sendResponse: Types.DirectoryContactsResponder
): boolean {
  if (!isDirectoryContactsRequest(message)) return false;
  if (!isTrustedSender(sender) || !Regex.PURE_UNIT_DIGITS.test(message.unitNumber)) {
    sendResponse({ ok: false, reason: 'rejected' });
    return false;
  }

  void fetchDirectoryContacts(message.unitNumber).then(sendResponse);
  return true;
}

/**
 * Builds the Church Directory households endpoint path for a unit.
 *
 * @param unitNumber - Church unit number.
 * @returns Root-relative endpoint path with the unit query.
 */
export function buildHouseholdsPath(unitNumber: string): string {
  return `${Constants.DIRECTORY_HOUSEHOLDS_ENDPOINT}?unit=${encodeURIComponent(unitNumber)}`;
}

/**
 * Fetches a unit's Church Directory households using the signed-in session and minimizes them.
 *
 * @param unitNumber - Church unit number (digits only).
 * @param fetchImpl - Fetch implementation (injectable for tests).
 * @returns Minimized contacts, or the reason they could not be loaded.
 */
export async function fetchDirectoryContacts(
  unitNumber: string,
  fetchImpl: typeof fetch = fetch
): Promise<Types.DirectoryContactsResponse> {
  const url = `${Constants.CHURCH_DIRECTORY_URL}${buildHouseholdsPath(unitNumber)}`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
  } catch {
    return { ok: false, reason: 'network' };
  }

  if (Constants.HTTP_SIGNED_OUT_STATUSES.includes(response.status)) {
    return { ok: false, reason: 'signedOut' };
  }
  if (!response.ok) return { ok: false, reason: 'network' };

  // A lapsed session redirects to the sign-in page, which answers with HTML instead of JSON
  if (!Regex.JSON_CONTENT_TYPE.test(response.headers.get('content-type') || '')) {
    return { ok: false, reason: 'signedOut' };
  }

  try {
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) return { ok: false, reason: 'invalid' };
    return { ok: true, contacts: reduceDirectoryHouseholds(payload) };
  } catch {
    return { ok: false, reason: 'invalid' };
  }
}

/**
 * Reduces a raw Directory households payload to minimal contact records.
 * Addresses, coordinates, emails, photos, and privacy settings are dropped here.
 *
 * @param households - Raw households array returned by the Directory API.
 * @returns One contact per Directory member that has a UUID.
 */
export function reduceDirectoryHouseholds(households: unknown[]): Types.DirectoryContact[] {
  const contacts: Types.DirectoryContact[] = [];
  for (const household of households) {
    if (!isPlainRecord(household) || !Array.isArray(household.members)) continue;
    const householdUuid = readText(household.uuid);
    for (const member of household.members) {
      const contact = toDirectoryContact(member, householdUuid);
      if (contact) contacts.push(contact);
    }
  }
  return contacts;
}

/**
 * Asks the background script for a unit's Directory contacts (content-script side).
 *
 * @param unitNumber - Church unit number (digits only).
 * @returns Minimized contacts, or the reason they could not be loaded.
 */
export async function requestDirectoryContacts(
  unitNumber: string
): Promise<Types.DirectoryContactsResponse> {
  const request: Types.DirectoryContactsRequest = {
    type: Constants.DIRECTORY_CONTACTS_MESSAGE_TYPE,
    unitNumber,
  };

  try {
    const response: unknown = await browser.runtime.sendMessage(request);
    return isDirectoryContactsResponse(response) ? response : { ok: false, reason: 'network' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Returns true when a runtime message is a well-formed Directory contacts request. */
function isDirectoryContactsRequest(message: unknown): message is Types.DirectoryContactsRequest {
  return (
    isPlainRecord(message) &&
    message.type === Constants.DIRECTORY_CONTACTS_MESSAGE_TYPE &&
    typeof message.unitNumber === 'string'
  );
}

/** Returns true when a message comes from this extension running on an LCR host. */
function isTrustedSender(sender: Types.RuntimeMessageSender): boolean {
  return sender.id === browser.runtime.id && Regex.LCR_HOST_URL.test(sender.url || '');
}

/** Returns true when a background reply has the Directory contacts response shape. */
function isDirectoryContactsResponse(value: unknown): value is Types.DirectoryContactsResponse {
  if (!isPlainRecord(value)) return false;
  if (value.ok === true) return Array.isArray(value.contacts);
  return value.ok === false && typeof value.reason === 'string';
}

/** Maps one raw Directory member to a minimal contact, or null when it has no UUID. */
function toDirectoryContact(member: unknown, householdUuid: string): Types.DirectoryContact | null {
  if (!isPlainRecord(member)) return null;
  const uuid = readText(member.uuid);
  if (!uuid) return null;

  const phone = isPlainRecord(member.phone) ? member.phone : {};
  const display = readText(phone.number);
  const dial = readText(phone.e164) || toDialNumber(display);

  return {
    uuid,
    householdUuid: readText(member.householdUuid) || householdUuid,
    head: member.head === true,
    name: readText(member.name),
    givenName: readText(member.givenName),
    surname: readText(member.surname),
    phoneDial: dial || null,
    phoneDisplay: display || dial || null,
  };
}
