/**
 * DOM identifiers, selectors, and inline styles for the Tithing Declaration Texts action.
 * Styles are applied through CSSOM (element.style), which page Content Security Policies allow.
 */

import * as Base from '@/types';

/* ==========================================================================
   DOM SELECTORS & IDENTIFIERS
   ========================================================================== */

export const Dom = {
  ...Base.Dom,
  /** Attribute marking every element the action injects, so it can be found and removed. */
  TITHING_CELL_ATTR: 'data-lcr-tools-tithing-text',
  /** Attribute caching a cell's rendered state so unchanged cells are not rebuilt. */
  TITHING_STATE_ATTR: 'data-lcr-tools-tithing-state',
  /** Attribute holding a page column's original inline width while the name column is narrowed. */
  TITHING_WIDTH_ATTR: 'data-lcr-tools-tithing-width',
  /** State attribute value for a household texted during the current cycle. */
  TITHING_TEXTED_STATE: 'texted',
  /** Element ID of the Next.js page data script. */
  TITHING_NEXT_DATA_ID: '__NEXT_DATA__',
  /** Selector for candidate tables on the page. */
  TITHING_TABLE_SELECTOR: 'table',
  /** Selector for a table's colgroup element. */
  TITHING_COLGROUP_SELECTOR: ':scope > colgroup',
  /** Selector for visually duplicated, screen-reader-hidden labels inside cells. */
  TITHING_HIDDEN_LABEL_SELECTOR: '[aria-hidden="true"]',
  /** Selector for declaration status radio inputs. */
  TITHING_RADIO_SELECTOR: 'input[type="radio"]',
  /** Selector for donation links that carry the participant ID. */
  TITHING_PARTICIPANT_LINK_SELECTOR: 'a[href*="participant-info"]',
  /** Element ID of the copy-mode popover. */
  TITHING_POPOVER_ID: 'lcr-tools-tithing-popover',
  /** Pixel gap between the Text button and the copy-mode popover. */
  TITHING_POPOVER_OFFSET_PX: 6,
  /** Pixel width of the copy-mode popover, also used to keep it on screen. */
  TITHING_POPOVER_WIDTH_PX: 320,
  /** Pixel margin kept between the copy-mode popover and the viewport edge. */
  TITHING_POPOVER_EDGE_PX: 8,
  /** Narrowest the Text column may be, in pixels. */
  TITHING_COLUMN_MIN_WIDTH_PX: 96,
  /** Narrowest the name column may be made to fit the Text column, in pixels. */
  TITHING_NAME_MIN_WIDTH_PX: 160,
  /** Width difference in pixels below which column widths are left alone. */
  TITHING_WIDTH_TOLERANCE_PX: 1,
  /** Inline styles for the injected header cell. */
  TITHING_HEADER_STYLE: { whiteSpace: 'nowrap', textAlign: 'center', boxSizing: 'border-box' },
  /** Inline styles for the injected body cells. */
  TITHING_CELL_STYLE: { textAlign: 'center', whiteSpace: 'nowrap' },
  /** Inline styles for the Text button. */
  TITHING_BUTTON_STYLE: {
    padding: '4px 12px',
    border: '1px solid #157493',
    borderRadius: '4px',
    background: '#157493',
    color: '#ffffff',
    font: 'inherit',
    fontSize: '13px',
    cursor: 'pointer',
  },
  /** Inline styles for the group holding a texted household's button and its × button. */
  TITHING_TEXTED_GROUP_STYLE: {
    display: 'inline-flex',
    alignItems: 'stretch',
    whiteSpace: 'nowrap',
  },
  /** Inline styles for the button of a household already texted this cycle (left of the ×). */
  TITHING_TEXTED_BUTTON_STYLE: {
    padding: '4px 8px 4px 10px',
    border: '1px solid #8fbfa5',
    borderRight: 'none',
    borderRadius: '4px 0 0 4px',
    background: '#eef7f1',
    color: '#1e6b47',
    font: 'inherit',
    fontSize: '13px',
    cursor: 'pointer',
  },
  /** Inline styles for the × button that removes a household's texted mark. */
  TITHING_UNMARK_BUTTON_STYLE: {
    padding: '0 7px',
    border: '1px solid #8fbfa5',
    borderLeft: '1px solid #c4dfcf',
    borderRadius: '0 4px 4px 0',
    background: '#eef7f1',
    color: '#1e6b47',
    font: 'inherit',
    fontSize: '15px',
    lineHeight: '1',
    cursor: 'pointer',
  },
  /** Inline styles for muted status text (loading or no number). */
  TITHING_MUTED_STYLE: { color: '#6b7280', fontSize: '12px', cursor: 'help' },
  /** Inline styles for the copy-mode popover container. */
  TITHING_POPOVER_STYLE: {
    position: 'fixed',
    zIndex: '2147483000',
    padding: '12px',
    background: '#ffffff',
    color: '#1f2937',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
    fontSize: '13px',
    lineHeight: '1.4',
  },
  /** Inline styles for the popover title. */
  TITHING_POPOVER_TITLE_STYLE: { fontWeight: '600', marginBottom: '8px' },
  /** Inline styles for the popover phone number and message text. */
  TITHING_POPOVER_TEXT_STYLE: {
    margin: '0 0 6px 0',
    padding: '6px 8px',
    background: '#f3f4f6',
    borderRadius: '4px',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    maxHeight: '140px',
    overflowY: 'auto',
    userSelect: 'text',
  },
  /** Inline styles for the popover buttons row. */
  TITHING_POPOVER_ROW_STYLE: { display: 'flex', gap: '6px', marginBottom: '10px' },
  /** Inline styles for popover buttons. */
  TITHING_POPOVER_BUTTON_STYLE: {
    padding: '4px 10px',
    border: '1px solid #157493',
    borderRadius: '4px',
    background: '#ffffff',
    color: '#157493',
    font: 'inherit',
    fontSize: '12px',
    cursor: 'pointer',
  },
  /** Inline styles that keep the clipboard fallback textarea off screen. */
  TITHING_HIDDEN_TEXTAREA_STYLE: {
    position: 'fixed',
    top: '-1000px',
    left: '-1000px',
    opacity: '0',
  },
} as const;
