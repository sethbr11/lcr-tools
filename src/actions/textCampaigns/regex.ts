/**
 * Regular expressions for the Text Campaigns action.
 */

import * as Base from '@/types';

/* ==========================================================================
   REGULAR EXPRESSIONS
   ========================================================================== */

export const Regex = {
  ...Base.Regex,
  /** Context: Header label of the member name column. */
  CAMPAIGN_NAME_HEADER: /^(?:preferred\s+|full\s+)?name$/i,
  /** Context: Header label of a custom report's Individual Phone column. */
  CAMPAIGN_INDIVIDUAL_PHONE_HEADER: /^individual\s+phone/i,
  /** Context: Header label of a custom report's Household Phone column. */
  CAMPAIGN_HOUSEHOLD_PHONE_HEADER: /^household\s+phone/i,
  /** Context: Header label of any other phone column. */
  CAMPAIGN_PHONE_HEADER: /phone/i,
  /** Context: Header label of the gender column. */
  CAMPAIGN_GENDER_HEADER: /^(?:gender|sex)$/i,
  /** Context: First phone-number-like run of characters in a cell, with any opening parenthesis. */
  CAMPAIGN_PHONE_TEXT: /\+?\(?\d[\d\s().-]{5,}\d/,
  /** Context: Every character that is not a digit. */
  CAMPAIGN_NON_DIGITS: /\D/g,
  /** Context: US country code at the start of an 11-digit number. */
  CAMPAIGN_US_COUNTRY_PREFIX: /^1(?=\d{10}$)/,
  /** Context: Campaign IDs and salts, which are lowercase hex. */
  CAMPAIGN_HEX_VALUE: /^[0-9a-f]+$/,
} as const;
