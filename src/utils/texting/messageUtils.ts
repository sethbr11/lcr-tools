/**
 * Builds text messages from templates: greetings, placeholder filling, and texted-on dates.
 * Shared by Tithing Declaration Texts and Text Campaigns.
 */

import { Constants, Regex, Types } from '../types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Builds the greeting for the person being texted.
 *
 * @param person - Names and gender.
 * @param style - Greeting style setting.
 * @returns "Brother Smith"/"Sister Smith", or the first name when gender is unknown.
 */
export function buildGreeting(person: Types.GreetingPerson, style: Types.GreetingStyle): string {
  const fallback = person.firstName || person.lastName;
  if (style !== 'formal' || !person.lastName || !person.gender) return fallback;
  if (Regex.MALE_GENDER.test(person.gender)) {
    return `${Constants.TEXTING_BROTHER_TITLE} ${person.lastName}`;
  }
  if (Regex.FEMALE_GENDER.test(person.gender)) {
    return `${Constants.TEXTING_SISTER_TITLE} ${person.lastName}`;
  }
  return fallback;
}

/**
 * Fills a template's {placeholders}. Lines containing an optional placeholder whose value is
 * empty are dropped; placeholders without a value are left as typed.
 *
 * @param template - Message template.
 * @param values - Placeholder values keyed by name.
 * @param optionalTokens - Placeholder names whose lines are dropped when their value is empty.
 * @returns Message text.
 */
export function renderMessage(
  template: string,
  values: Types.MessageValues,
  optionalTokens: readonly string[] = []
): string {
  const emptyTokens = optionalTokens
    .filter((token) => !values[token])
    .map(
      (token) =>
        `${Constants.TEXTING_PLACEHOLDER_OPEN}${token}${Constants.TEXTING_PLACEHOLDER_CLOSE}`
    );
  return template
    .split(Regex.NEWLINE)
    .filter((line) => !emptyTokens.some((token) => line.includes(token)))
    .join('\n')
    .replace(Regex.TEXTING_PLACEHOLDER_TOKEN, (token, key: string) =>
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : token
    )
    .trim();
}

/**
 * Formats a texted timestamp as a short date such as "Dec 3".
 *
 * @param iso - ISO timestamp.
 * @returns Short local date, or an empty string for invalid input.
 */
export function formatTextedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, Constants.TEXTING_TEXTED_DATE_OPTIONS);
}

/**
 * Reads a stored greeting style, falling back to the default.
 *
 * @param value - Raw stored value.
 * @returns A supported greeting style.
 */
export function normalizeGreetingStyle(value: unknown): Types.GreetingStyle {
  return value === 'firstName' ? 'firstName' : Constants.TEXTING_DEFAULT_GREETING_STYLE;
}
