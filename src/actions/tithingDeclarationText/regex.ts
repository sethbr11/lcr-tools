/**
 * Regular expressions for the Tithing Declaration Texts action.
 */

import * as Base from '@/types';

/* ==========================================================================
   REGULAR EXPRESSIONS
   ========================================================================== */

export const Regex = {
  ...Base.Regex,
  /** Context: Participant ID query parameter in the page's donation links. */
  PARTICIPANT_ID_PARAM: /[?&]id=(\d+)/,
  /** Context: Everything from the first non-letter onward in a lowercased header label. */
  HEADER_LABEL_TAIL: /[^a-z\s].*$/s,
  /** Context: Message template placeholders. */
  PLACEHOLDER_TOKEN: /\{(greeting|firstName|lastName|year|schedulingLink)\}/g,
  /** Context: Template line that contains the scheduling link placeholder. */
  SCHEDULING_LINK_TOKEN: /\{schedulingLink\}/,
  /** Context: LCR gender values meaning male. */
  MALE_GENDER: /^(?:m|male)$/i,
  /** Context: LCR gender values meaning female. */
  FEMALE_GENDER: /^(?:f|female)$/i,
  /** Context: LCR declaration status values meaning a declaration was recorded. */
  DECLARED_STATUS:
    /^(?:full|part(?:ial)?|non(?:[\s_-]?(?:tithe|payer|tithe[\s_-]?payer))?|exempt)$/i,
  /** Context: Platform strings for macOS, where sms: links open Messages. */
  MAC_PLATFORM: /mac/i,
  /** Context: Four-digit year value in the page URL. */
  YEAR_VALUE: /^\d{4}$/,
  /** Context: Page endpoints (by last path segment) that may reveal the current org and unit. */
  UNIT_ENDPOINT_PATH: /\/(?:initializationData|accessible-units|me)\/?$/,
  /** Context: Finance org ID in the page's menu endpoint path (e.g. '/api/menu/99999'). */
  MENU_ORG_PATH: /\/api\/menu\/(\d+)(?:[/?#]|$)/,
  /** Context: Positive whole number written as digits. */
  POSITIVE_DIGITS: /^[1-9]\d*$/,
  /** Context: Characters removed when building a comparable name key. */
  NAME_KEY_STRIP: /[^\p{L}\p{N}]/gu,
  /** Context: Web address allowed as a scheduling link. */
  HTTP_URL: /^https?:\/\/\S+$/i,
} as const;
