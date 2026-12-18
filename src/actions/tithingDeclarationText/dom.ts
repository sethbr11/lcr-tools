/**
 * DOM identifiers and selectors for the Tithing Declaration Texts action. Shared Text column
 * styles and identifiers live in the global Dom (TEXTING_*).
 */

import * as Base from '@/types';

/* ==========================================================================
   DOM SELECTORS & IDENTIFIERS
   ========================================================================== */

export const Dom = {
  ...Base.Dom,
  /** Element ID of the Next.js page data script. */
  TITHING_NEXT_DATA_ID: '__NEXT_DATA__',
  /** Selector for candidate tables on the page. */
  TITHING_TABLE_SELECTOR: 'table',
  /** Selector for visually duplicated, screen-reader-hidden labels inside cells. */
  TITHING_HIDDEN_LABEL_SELECTOR: '[aria-hidden="true"]',
  /** Selector for declaration status radio inputs. */
  TITHING_RADIO_SELECTOR: 'input[type="radio"]',
  /** Selector for donation links that carry the participant ID. */
  TITHING_PARTICIPANT_LINK_SELECTOR: 'a[href*="participant-info"]',
} as const;
