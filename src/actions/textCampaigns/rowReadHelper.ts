/**
 * Reads a member row's name, phone number, and gender. The facts stay in this content script's
 * memory; only salted hashes of the phone and name are ever stored.
 */

import { toPersonKey, toPhoneKey } from './campaignMarksHelper';
import { Constants, Regex, Types } from './types';
import { cleanCellContent, firstToken, parseFullName, toDialNumber } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Reads one member row. The first phone column with a number wins (Individual Phone before
 * Household Phone on custom reports).
 *
 * @param cells - The row's page-owned cells.
 * @param contract - Verified table.
 * @returns Row facts, or null when the row has no name.
 */
export function readMemberRow(
  cells: HTMLTableCellElement[],
  contract: Types.PageContract
): Types.RowInfo | null {
  const nameText = cleanCellContent(cells[contract.nameIndex]);
  if (!nameText) return null;
  const { firstName, lastName } = parseFullName(nameText);
  const phoneDisplay = readPhone(cells, contract.phoneIndexes);
  const genderText =
    contract.genderIndex === null ? '' : cleanCellContent(cells[contract.genderIndex]);

  return {
    firstName: firstToken(firstName),
    lastName,
    gender: genderText || null,
    phoneDisplay,
    phoneDial: toDialNumber(phoneDisplay),
    phoneKey: phoneDisplay ? toPhoneKey(phoneDisplay) : '',
    personKey: toPersonKey(firstName, lastName),
  };
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Returns the first phone number found in the phone columns, or an empty string. */
function readPhone(cells: HTMLTableCellElement[], indexes: number[]): string {
  for (const index of indexes) {
    const match = cleanCellContent(cells[index]).match(Regex.CAMPAIGN_PHONE_TEXT);
    const phone = match?.[0].trim() ?? '';
    const digits = toPhoneKey(phone).length;
    if (
      digits >= Constants.CAMPAIGN_MIN_PHONE_DIGITS &&
      digits <= Constants.CAMPAIGN_MAX_PHONE_DIGITS
    ) {
      return phone;
    }
  }
  return '';
}
