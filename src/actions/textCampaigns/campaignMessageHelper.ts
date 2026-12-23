/**
 * Builds a campaign's text message for one member.
 */

import { Constants, Types } from './types';
import { buildGreeting, renderMessage } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Fills the campaign template's placeholders for a member. A line with {link} is left out when
 * the campaign has no link.
 *
 * @param campaign - Campaign message settings.
 * @param person - Member's names and gender.
 * @returns Message text.
 */
export function buildCampaignMessage(
  campaign: Types.CampaignDraft,
  person: Types.GreetingPerson
): string {
  return renderMessage(
    campaign.message,
    {
      greeting: buildGreeting(person, campaign.greetingStyle),
      firstName: person.firstName,
      lastName: person.lastName,
      link: campaign.link,
    },
    Constants.CAMPAIGN_OPTIONAL_TOKENS
  );
}
