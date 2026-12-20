/**
 * Data constants and copy text for the Text Campaigns action.
 */

import * as Base from '@/types';

/* ==========================================================================
   CONSTANTS
   ========================================================================== */

export const Constants = {
  ...Base.Constants,
  /** Local storage key holding saved campaigns, the selected campaign, and the texting method. */
  CAMPAIGN_STORE_KEY: 'lcr_text_campaigns',
  /** Local storage key holding hashed texted marks for every campaign. */
  CAMPAIGN_MARKS_KEY: 'lcr_text_campaign_marks',
  /** Action name shown in the LCR maintenance modal. */
  CAMPAIGN_ACTION_NAME: 'Text Campaigns',
  /** What no longer matched when the Member Directory table changes. */
  CAMPAIGN_LAYOUT_REASON:
    'The Member Directory table no longer shows the Name and phone columns that Text Campaigns reads.',
  /** Prefix of diagnostic console messages (never followed by member data). */
  CAMPAIGN_LOG_PREFIX: 'LCR Tools Text Campaigns:',
  /** Diagnostic logged when saving campaigns fails. */
  CAMPAIGN_SAVE_FAILED_LOG: 'Could not save campaigns to extension storage.',
  /** Diagnostic logged when texted marks could not be read or saved. */
  CAMPAIGN_MARKS_SAVE_FAILED_LOG: 'Texted marks could not be read or saved; nothing was changed.',
  /** Diagnostic logged when the browser could not hash rows, so the Text column stays off. */
  CAMPAIGN_HASH_FAILED_LOG: 'Rows could not be hashed; the Text column is off on this page.',
  /** Web Lock name that serializes updates to the campaign and marks storage keys. */
  CAMPAIGN_STORAGE_LOCK: 'lcr-tools-text-campaigns',
  /** Number of random bytes in a campaign ID. */
  CAMPAIGN_ID_BYTES: 8,
  /** Number of random bytes in a campaign's hashing salt. */
  CAMPAIGN_SALT_BYTES: 16,
  /** Separator between the parts of a hashed mark key. */
  CAMPAIGN_KEY_SEPARATOR: '|',
  /** Fewest digits a phone number must have to be texted. */
  CAMPAIGN_MIN_PHONE_DIGITS: 7,
  /** Counts shown before any rows are read. */
  CAMPAIGN_EMPTY_COUNTS: { texted: 0, total: 0, missing: 0 },
  /** Format of the day stored with each texted mark (no time of day is kept). */
  CAMPAIGN_MARK_DATE_FORMAT: 'YYYY-MM-DD',
  /** Most digits a phone number can have (E.164); more means two numbers ran together. */
  CAMPAIGN_MAX_PHONE_DIGITS: 15,
  /** Longest campaign name kept, in characters. */
  CAMPAIGN_NAME_MAX_LENGTH: 60,
  /** Placeholders whose line is left out of the message when their value is empty. */
  CAMPAIGN_OPTIONAL_TOKENS: ['link'],
  /** Message a new campaign starts with. */
  CAMPAIGN_DEFAULT_MESSAGE: 'Hi {greeting}!\n{link}',
  /** Title of the panel on the page. */
  CAMPAIGN_PANEL_TITLE: 'Text Campaigns',
  /** Label of the campaign picker. */
  CAMPAIGN_SELECT_LABEL: 'Campaign',
  /** Picker choice that hides the Text column. */
  CAMPAIGN_NONE_OPTION: 'None (hide the Text column)',
  /** Label of the button that creates a campaign. */
  CAMPAIGN_NEW_LABEL: 'New',
  /** Label of the create button while no campaign exists yet. */
  CAMPAIGN_NEW_FIRST_LABEL: 'New campaign',
  /** Tooltip of the button that creates a campaign. */
  CAMPAIGN_NEW_TITLE: 'Create a new text campaign',
  /** Tooltip of the button that edits the selected campaign. */
  CAMPAIGN_EDIT_TITLE: "Change this campaign's name, message, or link",
  /** Tooltip of the button that forgets who was texted for the selected campaign. */
  CAMPAIGN_RESET_TITLE: 'Forget who was texted for this campaign',
  /** Tooltip of the button that deletes the selected campaign. */
  CAMPAIGN_DELETE_TITLE: 'Delete this campaign',
  /** Count added to the panel title while collapsed; {{texted}} and {{total}} are replaced. */
  CAMPAIGN_COLLAPSED_COUNT: ' · {{texted}}/{{total}}',
  /** Label of the button that edits the selected campaign. */
  CAMPAIGN_EDIT_LABEL: 'Edit',
  /** Label of the button that forgets who was texted for the selected campaign. */
  CAMPAIGN_RESET_LABEL: 'Reset marks',
  /** Label of the panel button that hides the panel's body. */
  CAMPAIGN_COLLAPSE_LABEL: '–',
  /** Label of the panel button that shows the panel's body. */
  CAMPAIGN_EXPAND_LABEL: '+',
  /** Tooltip of the panel button that hides the panel's body. */
  CAMPAIGN_COLLAPSE_TITLE: 'Hide the campaign panel',
  /** Tooltip of the panel button that shows the panel's body. */
  CAMPAIGN_EXPAND_TITLE: 'Show the campaign panel',
  /** Panel status while campaigns load. */
  CAMPAIGN_STATUS_LOADING: 'Loading campaigns…',
  /** Panel status when no campaign exists yet. */
  CAMPAIGN_STATUS_NO_CAMPAIGNS:
    'Create a campaign to add a Text button for each member on this list.',
  /** Panel status when campaigns exist but none is selected. */
  CAMPAIGN_STATUS_CHOOSE: 'Choose a campaign to add the Text column.',
  /** Panel status while the page's member list loads. */
  CAMPAIGN_STATUS_WAITING: 'Waiting for the member list to load…',
  /** Panel status when this browser could not hash rows to check texted marks. */
  CAMPAIGN_STATUS_UNSUPPORTED:
    'This browser could not check who was texted, so the Text column is off. Reload to try again.',
  /** Panel status on a custom report without a phone field. */
  CAMPAIGN_STATUS_MISSING_PHONE:
    'This report has no phone field. Edit the report, add Individual Phone (or Household Phone), save it, and open the report again.',
  /** Panel status when the Member Directory's Phone Number column is hidden. */
  CAMPAIGN_STATUS_PHONE_HIDDEN:
    'No Phone Number column. Check Phone Number under Show to add the Text column.',
  /** Warning shown when Phone Number is unchecked while a campaign is selected. */
  CAMPAIGN_PHONE_HIDDEN_WARNING:
    'Hiding Phone Number turns off the Text column. Check it again under Show to keep texting.',
  /** Panel status with the texted count; {{texted}} and {{total}} are replaced. */
  CAMPAIGN_STATUS_COUNT: '{{texted}} of {{total}} texted on this page',
  /** Added to the texted count when rows have no number; {{missing}} is replaced. */
  CAMPAIGN_STATUS_MISSING_SUFFIX: ' · {{missing}} with no number',
  /** Title of the copy-mode popover. */
  CAMPAIGN_POPOVER_TITLE: 'Text this member',
  /** Tooltip of the Text button. */
  CAMPAIGN_BUTTON_TITLE: 'Copy the campaign message and open a text to this member',
  /** Tooltip on rows without a phone number. */
  CAMPAIGN_NO_PHONE_REASON: 'This row has no phone number.',
  /** Note prefix on rows whose number was texted for someone else in this campaign. */
  CAMPAIGN_NUMBER_TEXTED_PREFIX: 'Same number texted ',
  /** Title of the editor for a new campaign. */
  CAMPAIGN_EDITOR_NEW_TITLE: 'New Text Campaign',
  /** Title of the editor for an existing campaign. */
  CAMPAIGN_EDITOR_EDIT_TITLE: 'Edit Text Campaign',
  /** Label of the campaign name field. */
  CAMPAIGN_NAME_FIELD: 'Campaign name',
  /** Placeholder of the campaign name field. */
  CAMPAIGN_NAME_PLACEHOLDER: 'e.g. Temple night invitations',
  /** Label of the message field. */
  CAMPAIGN_MESSAGE_FIELD: 'Message',
  /** Help text under the message field. */
  CAMPAIGN_MESSAGE_HELP:
    'Placeholders: {greeting}, {firstName}, {lastName}, {link}. A line with {link} is left out when no link is set.',
  /** Label of the greeting field. */
  CAMPAIGN_GREETING_FIELD: 'Greeting',
  /** Label of the link field. */
  CAMPAIGN_LINK_FIELD: 'Link (optional)',
  /** Placeholder of the link field. */
  CAMPAIGN_LINK_PLACEHOLDER: 'https://',
  /** Label of the texting method field. */
  CAMPAIGN_METHOD_FIELD: 'How to send texts',
  /** Help under the texting method field. */
  CAMPAIGN_METHOD_HELP: 'Applies to every campaign.',
  /** Label of the message preview. */
  CAMPAIGN_PREVIEW_FIELD: 'Preview (sample: {{name}})',
  /** Label of the editor's save button. */
  CAMPAIGN_SAVE_LABEL: 'Save',
  /** Label of the editor's cancel button. */
  CAMPAIGN_CANCEL_LABEL: 'Cancel',
  /** Label of the editor's delete button. */
  CAMPAIGN_DELETE_LABEL: 'Delete',
  /** Editor error when the name is empty. */
  CAMPAIGN_NAME_REQUIRED: 'Enter a campaign name.',
  /** Editor error when the message is empty. */
  CAMPAIGN_MESSAGE_REQUIRED: 'Enter a message.',
  /** Editor error when the link is not a web address. */
  CAMPAIGN_LINK_INVALID: 'Links must start with http:// or https://.',
  /** Error when campaigns could not be saved. */
  CAMPAIGN_SAVE_FAILED: 'The campaign could not be saved. Try again.',
  /** Toast shown when a texted mark could not be saved. */
  CAMPAIGN_MARK_SAVE_FAILED: 'That texted mark could not be saved. Try again.',
  /** Title of the delete confirmation. */
  CAMPAIGN_DELETE_CONFIRM_TITLE: 'Delete campaign?',
  /** Delete confirmation message; {{name}} is replaced. */
  CAMPAIGN_DELETE_CONFIRM_MESSAGE:
    'Delete "{{name}}" and forget who was texted for it? This cannot be undone.',
  /** Title of the reset confirmation. */
  CAMPAIGN_RESET_CONFIRM_TITLE: 'Reset texted marks?',
  /** Reset confirmation message; {{name}} is replaced. */
  CAMPAIGN_RESET_CONFIRM_MESSAGE:
    'Forget who was texted for "{{name}}"? Every member shows Text again. This cannot be undone.',
  /** Label of the reset confirmation button. */
  CAMPAIGN_RESET_CONFIRM_LABEL: 'Reset',
  /** Longest wait (ms) for LCR to finish redrawing the table before the Text column follows it. */
  CAMPAIGN_TABLE_SETTLE_MS: 4000,
} as const;
