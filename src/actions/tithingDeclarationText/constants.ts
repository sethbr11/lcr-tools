/**
 * Data constants, copy text, and query text for the Tithing Declaration Texts action.
 */

import * as Base from '@/types';

/* ==========================================================================
   CONSTANTS
   ========================================================================== */

export const Constants = {
  ...Base.Constants,
  /** Local storage key holding the tithing texting settings. */
  TITHING_SETTINGS_KEY: 'lcr_tithing_text_settings',
  /** Local storage key holding hashed marks of households already texted. */
  TITHING_LOG_KEY: 'lcr_tithing_text_log',
  /** Lock name that serializes texted-mark updates across tabs. */
  TITHING_LOG_LOCK: 'lcr-tools-tithing-texts',
  /** Default message template; a line containing {schedulingLink} is dropped when no link is set. */
  TITHING_DEFAULT_TEMPLATE:
    'Hi {greeting}! Tithing declaration is underway, and the bishop would love to meet with you before the end of the year. Let me know a time that works for you.\nYou can also pick a time here: {schedulingLink}',
  /** Default reset behavior for texted marks. */
  TITHING_DEFAULT_RESET_MODE: 'annual',
  /** Default month (1-12) when texted marks reset each year. */
  TITHING_DEFAULT_RESET_MONTH: 1,
  /** Default day of month when texted marks reset each year. */
  TITHING_DEFAULT_RESET_DAY: 15,
  /** Number of months in a year, used to validate the reset month. */
  TITHING_MONTHS_IN_YEAR: 12,
  /** Largest day number in any month, used to validate the reset day. */
  TITHING_MAX_DAY_OF_MONTH: 31,
  /** Same-origin LCR Finance GraphQL endpoint path. */
  TITHING_GRAPHQL_ENDPOINT: '/api/graphql',
  /** GraphQL operation name the LCR Finance page uses for declaration statuses. */
  TITHING_GRAPHQL_OPERATION: 'declarationStatuses',
  /** Trimmed declaration query requesting only names, status, gender, and IDs (no amounts). */
  TITHING_TRIMMED_QUERY:
    'query declarationStatuses($orgId: Long!, $year: Int!, $unitNumber: Long!) { tithingDeclarationStatus(orgId: $orgId, year: $year, unitNumber: $unitNumber) { details { name nameSort status gender participantId uuId hohUuId unitNumber } } }',
  /** Exact query text the page sends; used only if the trimmed query is refused. */
  TITHING_EXACT_QUERY:
    'query declarationStatuses($orgId: Long!, $year: Int!, $unitNumber: Long!) {\n  tithingDeclarationStatus(orgId: $orgId, year: $year, unitNumber: $unitNumber) {\n    submissionDate\n    readyForSubmission\n    details {\n      name\n      nameSort\n      status\n      declaredBy\n      declaredByUnitNumber\n      melchizedek\n      mrn\n      age\n      gender\n      participantId\n      uuId\n      hohUuId\n      unitNumber\n      donationDetails {\n        isoCurrencyCode\n        tithingAmount\n        fastOfferingAmount\n        totalAmount\n        __typename\n      }\n      __typename\n    }\n    __typename\n  }\n}\n',
  /** URL query parameter holding the selected declaration year. */
  TITHING_YEAR_PARAM: 'declarationYear',
  /** Maximum object depth walked when searching page data for org and unit numbers. */
  TITHING_UNIT_SEARCH_MAX_DEPTH: 10,
  /** Normalized header label of the member name column. */
  TITHING_HEADER_NAME: 'name',
  /** Normalized header labels of the declaration status radio columns. */
  TITHING_STATUS_HEADERS: ['full', 'part', 'non'] as readonly string[],
  /** Normalized header labels that must also be present for the table to be recognized. */
  TITHING_CONTRACT_HEADERS: [
    'declared by member',
    'declared by bishop',
    'done',
  ] as readonly string[],
  /** Header labels that mark a table as the declaration table even when other columns changed. */
  TITHING_LAYOUT_SIGNAL_HEADERS: ['declared by member', 'declared by bishop'] as readonly string[],
  /** Template placeholders whose lines are dropped when they have no value. */
  TITHING_OPTIONAL_TOKENS: ['schedulingLink'] as readonly string[],
  /** Action name shown in the LCR maintenance modal. */
  TITHING_ACTION_NAME: 'Tithing Declaration Texts',
  /** Maintenance modal details when the declaration table no longer matches. */
  TITHING_LAYOUT_REASON:
    'The tithing declaration table columns changed, so Text buttons are turned off until the tool is updated.',
  /** Tooltip on the Text button for households not texted yet. */
  TITHING_BUTTON_TITLE: 'Copy the message and open a text to this household',
  /** Tooltip when no single Directory member matches the household. */
  TITHING_REASON_NO_MATCH: 'No single matching member was found in the Church Directory.',
  /** Tooltip when the household's member is not in the Church Directory. */
  TITHING_REASON_NOT_IN_DIRECTORY: 'This member is not listed in the Church Directory.',
  /** Tooltip when no household head shares a phone number in the Church Directory. */
  TITHING_REASON_NO_PHONE: 'No phone number is shared in the Church Directory.',
  /** Tooltip when page status and LCR data disagree about the declaration. */
  TITHING_REASON_DISAGREE: 'The page and LCR data disagree about this declaration.',
  /** Tooltip when Church Directory contacts could not be loaded. */
  TITHING_REASON_DIRECTORY_UNAVAILABLE: 'Church Directory phone numbers could not be loaded.',
  /** Warning toast when no unit number could be found. */
  TITHING_UNIT_TOAST:
    'LCR Tools could not find your unit number. Add it in LCR Tools → More → Tithing Declaration Texts.',
  /** Warning toast when the Church Directory session is missing. */
  TITHING_DIRECTORY_SIGNED_OUT_TOAST:
    'Sign in to the Church Directory to load phone numbers. Click here to open it.',
  /** Warning toast when Church Directory contacts fail for another reason. */
  TITHING_DIRECTORY_ERROR_TOAST:
    'Phone numbers could not be loaded from the Church Directory. Click here to open it.',
  /** Interval for checking radio states that LCR updates without firing events, in milliseconds. */
  TITHING_STATE_POLL_MS: 1000,
  /** Separator between unit number and member UUID before hashing a texted-log key. */
  TITHING_LOG_KEY_SEPARATOR: ':',
  /** Console prefix for tithing texting diagnostics (never includes member data). */
  TITHING_LOG_PREFIX: '[LCR Tools - Tithing Texts]',
  /** Console note naming where the unit number was found (the source follows). */
  TITHING_UNIT_FOUND_LOG: 'Unit found from',
  /** Console note added when the unit was found without an LCR Finance org ID. */
  TITHING_NO_ORG_ID_LOG: ' (no org ID)',
  /** Console note when declarations are matched by member ID. */
  TITHING_MATCH_BY_ID_LOG: 'Matching by member ID.',
  /** Console note when declarations are unavailable and rows are matched by name. */
  TITHING_MATCH_BY_NAME_LOG: 'Matching by name only.',
  /** Console note when Church Directory contacts could not be loaded. */
  TITHING_DIRECTORY_UNAVAILABLE_LOG: 'Church Directory unavailable',
  /** Console note when page data fails to load for an unexpected reason. */
  TITHING_LOAD_FAILED_LOG: 'Page data could not be loaded; rows will show no number.',
  /** Title of the copy-mode popover. */
  TITHING_POPOVER_TITLE: 'Text this household',
  /** Status banner text after settings are saved. */
  TITHING_SETTINGS_SAVED: 'Tithing text settings saved.',
  /** Status banner text when settings could not be saved. */
  TITHING_SETTINGS_SAVE_FAILED: 'Settings could not be saved. Please try again.',
  /** Status banner text after texted marks are cleared. */
  TITHING_LOG_CLEARED: 'Texted marks cleared.',
  /** Status banner text when the scheduling link is not a web address. */
  TITHING_INVALID_URL: 'The scheduling link must start with http:// or https://.',
  /** Status banner text when the unit number is not 2 to 8 digits. */
  TITHING_INVALID_UNIT: 'The unit number must be 2 to 8 digits.',
} as const;
