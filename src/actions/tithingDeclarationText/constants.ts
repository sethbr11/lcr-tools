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
  /** Default message template; a line containing {schedulingLink} is dropped when no link is set. */
  TITHING_DEFAULT_TEMPLATE:
    'Hi {greeting}! Tithing declaration is underway, and the bishop would love to meet with you before the end of the year. Let me know a time that works for you.\nYou can also pick a time here: {schedulingLink}',
  /** Default greeting style (Brother/Sister). */
  TITHING_DEFAULT_GREETING_STYLE: 'formal',
  /** Default texting method (sms on macOS, copy elsewhere). */
  TITHING_DEFAULT_TEXTING_METHOD: 'auto',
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
  /** Header text of the injected column. */
  TITHING_COLUMN_HEADER: 'Text',
  /** Label of the Text button for households not texted yet. */
  TITHING_BUTTON_LABEL: 'Text',
  /** Label prefix of the button for households already texted this cycle. */
  TITHING_TEXTED_LABEL_PREFIX: 'Texted ✓ ',
  /** Tooltip prefix on the button for households already texted this cycle. */
  TITHING_TEXTED_TITLE_PREFIX: 'Texted on ',
  /** Tooltip suffix explaining that an already-texted household can be texted again. */
  TITHING_TEXTED_TITLE_SUFFIX: '. Click to text again.',
  /** Label of the button that removes a household's texted mark. */
  TITHING_UNMARK_LABEL: '×',
  /** Tooltip and accessible name of the button that removes a household's texted mark. */
  TITHING_UNMARK_TITLE: 'Remove the texted mark',
  /** Tooltip on the Text button for households not texted yet. */
  TITHING_BUTTON_TITLE: 'Copy the message and open a text to this household',
  /** Label shown when a household cannot be texted. */
  TITHING_NO_NUMBER_LABEL: 'No number',
  /** Placeholder shown while data is loading. */
  TITHING_LOADING_LABEL: '…',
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
  /** Warning toast when the declaration table layout no longer matches what the tool expects. */
  TITHING_LAYOUT_TOAST:
    'LCR Tools: The tithing declaration page changed, so Text buttons are turned off until the tool is updated.',
  /** Warning toast when no unit number could be found. */
  TITHING_UNIT_TOAST:
    'LCR Tools could not find your unit number. Add it in LCR Tools → More → Tithing Declaration Texts.',
  /** Warning toast when the Church Directory session is missing. */
  TITHING_DIRECTORY_SIGNED_OUT_TOAST:
    'Sign in to the Church Directory to load phone numbers. Click here to open it.',
  /** Warning toast when Church Directory contacts fail for another reason. */
  TITHING_DIRECTORY_ERROR_TOAST:
    'Phone numbers could not be loaded from the Church Directory. Click here to open it.',
  /** Success toast after the message is copied and the messaging app is opening. */
  TITHING_SENT_TOAST: 'Message copied. Opening your messaging app…',
  /** Toast when the messaging app opens but the clipboard copy failed. */
  TITHING_SENT_NO_COPY_TOAST: 'Opening your messaging app… (the message could not be copied).',
  /** Toast when copying from the copy-mode popover fails. */
  TITHING_COPY_FAILED_TOAST: 'Could not copy. Select the text and copy it manually.',
  /** Duration in milliseconds for tithing texting toasts. */
  TITHING_TOAST_DURATION_MS: 6000,
  /** Debounce in milliseconds before re-rendering after page changes. */
  TITHING_RENDER_DEBOUNCE_MS: 150,
  /** How long the table may look changed (while LCR is still loading it) before warning, in milliseconds. */
  TITHING_LAYOUT_GRACE_MS: 15000,
  /** Interval for checking radio states that LCR updates without firing events, in milliseconds. */
  TITHING_STATE_POLL_MS: 1000,
  /** Title used for men in the formal greeting. */
  TITHING_BROTHER_TITLE: 'Brother',
  /** Title used for women in the formal greeting. */
  TITHING_SISTER_TITLE: 'Sister',
  /** URL scheme that opens the system messaging app. */
  TITHING_SMS_SCHEME: 'sms:',
  /** Separator and parameter that pre-fill the message body (RFC 5724). */
  TITHING_SMS_BODY_PARAM: '?body=',
  /** Hash algorithm used to store texted marks without raw member IDs. */
  TITHING_HASH_ALGORITHM: 'SHA-256',
  /** Radix used to write hash bytes as hexadecimal. */
  TITHING_HEX_RADIX: 16,
  /** Number of hexadecimal characters per hash byte. */
  TITHING_HEX_BYTE_WIDTH: 2,
  /** Separator between unit number and member UUID before hashing a texted-log key. */
  TITHING_LOG_KEY_SEPARATOR: ':',
  /** Console prefix for tithing texting diagnostics (never includes member data). */
  TITHING_LOG_PREFIX: '[LCR Tools - Tithing Texts]',
  /** Console note when page data fails to load for an unexpected reason. */
  TITHING_LOAD_FAILED_LOG: 'Page data could not be loaded; rows will show no number.',
  /** Date format options for the texted-on label. */
  TITHING_TEXTED_DATE_OPTIONS: { month: 'short', day: 'numeric' } as Intl.DateTimeFormatOptions,
  /** Title of the copy-mode popover. */
  TITHING_POPOVER_TITLE: 'Text this household',
  /** Label of the popover button that copies the phone number. */
  TITHING_COPY_NUMBER_LABEL: 'Copy number',
  /** Label of the popover button that copies the message. */
  TITHING_COPY_MESSAGE_LABEL: 'Copy message',
  /** Label shown briefly on a popover button after a successful copy. */
  TITHING_COPIED_LABEL: 'Copied!',
  /** Label of the popover close button. */
  TITHING_CLOSE_LABEL: 'Close',
  /** Milliseconds a popover button shows its copied label. */
  TITHING_COPIED_RESET_MS: 1500,
  /** Sample first name used in the settings preview. */
  TITHING_PREVIEW_FIRST_NAME: 'John',
  /** Sample last name used in the settings preview. */
  TITHING_PREVIEW_LAST_NAME: 'Smith',
  /** Sample gender used in the settings preview. */
  TITHING_PREVIEW_GENDER: 'MALE',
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
