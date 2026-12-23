/**
 * Builds the tithing declaration text message from the settings template.
 * Also used by the popup settings preview.
 */

import { Constants, Types } from './types';
import { buildGreeting, renderMessage } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Fills the settings template for one person. A line containing {schedulingLink} is dropped
 * when no link is set.
 *
 * @param person - Recipient names and gender.
 * @param settings - Current settings.
 * @param year - Declaration year.
 * @returns Message text.
 */
export function buildTithingMessage(
  person: Types.GreetingPerson,
  settings: Types.TithingTextSettings,
  year: number
): string {
  const values: Types.MessageValues = {
    greeting: buildGreeting(person, settings.greetingStyle),
    firstName: person.firstName,
    lastName: person.lastName,
    year: String(year),
    schedulingLink: settings.schedulingUrl,
  };
  return renderMessage(settings.template, values, Constants.TITHING_OPTIONAL_TOKENS);
}
