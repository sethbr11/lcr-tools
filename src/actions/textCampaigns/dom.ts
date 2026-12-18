/**
 * DOM identifiers, selectors, and inline styles for the Text Campaigns action. Shared Text column
 * styles and identifiers live in the global Dom (TEXTING_*). Styles are applied through CSSOM,
 * which page Content Security Policies allow.
 */

import * as Base from '@/types';

/* ==========================================================================
   DOM SELECTORS & IDENTIFIERS
   ========================================================================== */

export const Dom = {
  ...Base.Dom,
  /** Selector for candidate member list tables. */
  CAMPAIGN_TABLE_SELECTOR: 'table',
  /** Element ID of the campaign panel. */
  CAMPAIGN_PANEL_ID: 'lcr-tools-campaign-panel',
  /** Element ID of the campaign picker. */
  CAMPAIGN_SELECT_ID: 'lcr-tools-campaign-select',
  /** Element ID of the New campaign button. */
  CAMPAIGN_NEW_BUTTON_ID: 'lcr-tools-campaign-new',
  /** Element ID of the Edit campaign button. */
  CAMPAIGN_EDIT_BUTTON_ID: 'lcr-tools-campaign-edit',
  /** Element ID of the Reset marks button. */
  CAMPAIGN_RESET_BUTTON_ID: 'lcr-tools-campaign-reset',
  /** Element ID of the button that hides or shows the panel body. */
  CAMPAIGN_TOGGLE_BUTTON_ID: 'lcr-tools-campaign-toggle',
  /** Element ID of the panel status line. */
  CAMPAIGN_STATUS_ID: 'lcr-tools-campaign-status',
  /** Element ID of the campaign editor modal. */
  CAMPAIGN_EDITOR_ID: 'lcr-tools-campaign-editor',
  /** Element ID of the editor's name field. */
  CAMPAIGN_NAME_INPUT_ID: 'lcr-tools-campaign-name',
  /** Element ID of the editor's message field. */
  CAMPAIGN_MESSAGE_INPUT_ID: 'lcr-tools-campaign-message',
  /** Element ID of the editor's greeting field. */
  CAMPAIGN_GREETING_SELECT_ID: 'lcr-tools-campaign-greeting',
  /** Element ID of the editor's link field. */
  CAMPAIGN_LINK_INPUT_ID: 'lcr-tools-campaign-link',
  /** Element ID of the editor's texting method field. */
  CAMPAIGN_METHOD_SELECT_ID: 'lcr-tools-campaign-method',
  /** Element ID of the editor's message preview. */
  CAMPAIGN_PREVIEW_ID: 'lcr-tools-campaign-preview',
  /** Element ID of the editor's error line. */
  CAMPAIGN_ERROR_ID: 'lcr-tools-campaign-error',
  /** Width of the campaign editor modal. */
  CAMPAIGN_EDITOR_WIDTH: '520px',
  /** Visible rows of the editor's message field. */
  CAMPAIGN_MESSAGE_ROWS: 5,
  /** Inline styles for the campaign panel, kept below modal dialogs. */
  CAMPAIGN_PANEL_STYLE: {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: '19000',
    width: '300px',
    boxSizing: 'border-box',
    padding: '10px 12px',
    background: '#ffffff',
    color: '#1f2937',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: '13px',
    lineHeight: '1.4',
  },
  /** Inline styles for the panel header row. */
  CAMPAIGN_PANEL_HEADER_STYLE: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
  },
  /** Inline styles for the panel title. */
  CAMPAIGN_PANEL_TITLE_STYLE: { fontWeight: '600', color: '#00509e' },
  /** Inline styles for the button that hides or shows the panel body. */
  CAMPAIGN_TOGGLE_STYLE: {
    padding: '0 8px',
    border: 'none',
    background: 'none',
    color: '#4b5563',
    font: 'inherit',
    fontSize: '16px',
    lineHeight: '1',
    cursor: 'pointer',
  },
  /** Inline styles for the panel body. */
  CAMPAIGN_PANEL_BODY_STYLE: { marginTop: '8px' },
  /** Inline styles for a row of panel controls. */
  CAMPAIGN_PANEL_ROW_STYLE: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '8px',
  },
  /** Inline styles for the campaign picker. */
  CAMPAIGN_SELECT_STYLE: {
    flex: '1',
    minWidth: '0',
    padding: '4px',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    font: 'inherit',
  },
  /** Inline styles for the panel status line. */
  CAMPAIGN_STATUS_STYLE: { color: '#374151' },
  /** Inline styles for an editor field wrapper. */
  CAMPAIGN_FIELD_STYLE: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    marginBottom: '12px',
  },
  /** Inline styles for an editor field label. */
  CAMPAIGN_LABEL_STYLE: { fontWeight: '600', color: '#1f2937', fontSize: '13px' },
  /** Inline styles for editor inputs, selects, and the message field. */
  CAMPAIGN_INPUT_STYLE: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '6px 8px',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    font: 'inherit',
    fontSize: '13px',
  },
  /** Inline styles for editor help text. */
  CAMPAIGN_HELP_STYLE: { color: '#6b7280', fontSize: '12px' },
  /** Inline styles for the editor's message preview. */
  CAMPAIGN_PREVIEW_STYLE: {
    padding: '8px 10px',
    background: '#f3f4f6',
    borderRadius: '4px',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    fontSize: '13px',
  },
  /** Inline styles for the editor's error line. */
  CAMPAIGN_ERROR_STYLE: { minHeight: '18px', color: '#b91c1c', fontSize: '13px' },
} as const;
