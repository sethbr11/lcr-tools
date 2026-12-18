/**
 * Shared DOM identifiers, selectors, and inline styles for injected Text columns, the copy-mode
 * popover, and other texting UI. Spread into the global Dom dictionary.
 * Styles are applied through CSSOM (element.style), which page Content Security Policies allow.
 */

/** Attribute marking every node of an injected Text column (header, cells, and col). */
const TEXTING_COLUMN_ATTR = 'data-lcr-tools-text-column';

/** Attribute marking texting UI added outside tables (popover and panels). */
const TEXTING_UI_ATTR = 'data-lcr-tools-text-ui';

/* ==========================================================================
   DOM
   ========================================================================== */

export const TextingDom = {
  /** Attribute marking every node of an injected Text column (header, cells, and col). */
  TEXTING_COLUMN_ATTR,
  /** Attribute marking texting UI added outside tables (popover and panels). */
  TEXTING_UI_ATTR,
  /** Selector matching every node texting features add to a page. */
  TEXTING_OWN_NODE_SELECTOR: `[${TEXTING_COLUMN_ATTR}], [${TEXTING_UI_ATTR}]`,
  /** Attribute holding a Text cell's rendered state. */
  TEXTING_STATE_ATTR: 'data-lcr-tools-text-state',
  /** Attribute holding a page column's original inline width while the name column is narrowed. */
  TEXTING_WIDTH_ATTR: 'data-lcr-tools-text-width',
  /** State attribute value for a row texted already. */
  TEXTING_TEXTED_STATE: 'texted',
  /** Selector for a table's own colgroup element. */
  TEXTING_COLGROUP_SELECTOR: ':scope > colgroup',
  /** Element ID of the copy-mode popover. */
  TEXTING_POPOVER_ID: 'lcr-tools-text-popover',
  /** Pixel gap between the Text button and the copy-mode popover. */
  TEXTING_POPOVER_OFFSET_PX: 6,
  /** Pixel width of the copy-mode popover, also used to keep it on screen. */
  TEXTING_POPOVER_WIDTH_PX: 320,
  /** Pixel margin kept between the copy-mode popover and the viewport edge. */
  TEXTING_POPOVER_EDGE_PX: 8,
  /** Narrowest the Text column may be, in pixels. */
  TEXTING_COLUMN_MIN_WIDTH_PX: 96,
  /** Narrowest the name column may be made to fit the Text column, in pixels. */
  TEXTING_NAME_MIN_WIDTH_PX: 160,
  /** Width difference in pixels below which column widths are left alone. */
  TEXTING_WIDTH_TOLERANCE_PX: 1,
  /** Inline styles for the injected header cell. */
  TEXTING_HEADER_STYLE: { whiteSpace: 'nowrap', textAlign: 'center', boxSizing: 'border-box' },
  /** Inline styles for the injected body cells. */
  TEXTING_CELL_STYLE: { textAlign: 'center', whiteSpace: 'nowrap' },
  /** Inline styles for the Text button. */
  TEXTING_BUTTON_STYLE: {
    padding: '4px 12px',
    border: '1px solid #157493',
    borderRadius: '4px',
    background: '#157493',
    color: '#ffffff',
    font: 'inherit',
    fontSize: '13px',
    cursor: 'pointer',
  },
  /** Inline styles for the group holding a texted row's button and its × button. */
  TEXTING_TEXTED_GROUP_STYLE: {
    display: 'inline-flex',
    alignItems: 'stretch',
    whiteSpace: 'nowrap',
  },
  /** Inline styles for the button of a row already texted (left of the ×). */
  TEXTING_TEXTED_BUTTON_STYLE: {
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
  /** Inline styles for the × button that removes a texted mark. */
  TEXTING_UNMARK_BUTTON_STYLE: {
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
  TEXTING_MUTED_STYLE: { color: '#4b5563', fontSize: '12px', cursor: 'help' },
  /** Inline styles for the note shown under a Text button (such as a number already texted). */
  TEXTING_NOTE_STYLE: { display: 'block', marginTop: '2px', color: '#92400e', fontSize: '12px' },
  /** Inline styles for the copy-mode popover container. */
  TEXTING_POPOVER_STYLE: {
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
  TEXTING_POPOVER_TITLE_STYLE: { fontWeight: '600', marginBottom: '4px' },
  /** Element ID of the popover title, which names the popover for screen readers. */
  TEXTING_POPOVER_TITLE_ID: 'lcr-tools-text-popover-title',
  /** Inline styles for the popover's note that the row was marked as texted. */
  TEXTING_POPOVER_NOTE_STYLE: { marginBottom: '8px', color: '#4b5563', fontSize: '12px' },
  /** Inline styles added to the popover's phone number so it is easy to read and type. */
  TEXTING_POPOVER_NUMBER_STYLE: {
    fontSize: '15px',
    fontVariantNumeric: 'tabular-nums',
    letterSpacing: '0.3px',
  },
  /** Inline styles for the popover phone number and message text. */
  TEXTING_POPOVER_TEXT_STYLE: {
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
  TEXTING_POPOVER_ROW_STYLE: { display: 'flex', gap: '6px', marginBottom: '10px' },
  /** Inline styles for popover buttons. */
  TEXTING_POPOVER_BUTTON_STYLE: {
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
  CLIPBOARD_TEXTAREA_STYLE: {
    position: 'fixed',
    top: '-1000px',
    left: '-1000px',
    opacity: '0',
  },
} as const;
