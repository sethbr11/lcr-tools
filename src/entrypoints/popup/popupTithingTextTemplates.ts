/**
 * Markup for the Tithing Declaration Texts settings view, injected into its placeholder so the
 * popup HTML file stays within the line limit.
 */

import { Constants, type Types } from '@/actions/tithingDeclarationText/types';
import { Dom } from '@/types';
import { escapeHtml } from '@/utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Builds the settings view markup.
 *
 * @returns HTML for the view's header and form.
 */
export function buildTithingTextViewHtml(): string {
  const monthOptions = Constants.MONTH_DISPLAY_NAMES.map(
    (name, index) => `<option value="${index + 1}">${escapeHtml(name)}</option>`
  ).join('');

  return `
    <div class="popup-header">
      <button id="${Dom.TITHING_TEXT_BACK_BUTTON_ID}" class="back-button" title="Back to More" aria-label="Back to More">
        <svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
      </button>
      <img src="/images/icon-48.png" alt="LCR Tools Icon" class="popup-logo" />
      <div class="popup-title">
        <h1>Tithing Declaration Texts</h1>
        <p class="popup-subtitle">Saved on this device</p>
      </div>
    </div>
    <div class="popup-content settings-view-content">
      <div id="${Dom.TITHING_TEXT_STATUS_ID}" class="status-banner"></div>
      <div class="tithing-text-field">
        <label class="tithing-text-label" for="${Dom.TITHING_TEXT_TEMPLATE_ID}">Message</label>
        <textarea id="${Dom.TITHING_TEXT_TEMPLATE_ID}" class="tithing-text-input" rows="6"></textarea>
        <span class="tithing-text-help">Placeholders: {greeting}, {firstName}, {lastName}, {year}, {schedulingLink}. A line with {schedulingLink} is left out when no link is set.</span>
      </div>
      <div class="tithing-text-field">
        <label class="tithing-text-label" for="${Dom.TITHING_TEXT_URL_ID}">Scheduling link (optional)</label>
        <input id="${Dom.TITHING_TEXT_URL_ID}" class="tithing-text-input" type="url" placeholder="https://" autocomplete="off" />
      </div>
      <div class="tithing-text-field">
        <label class="tithing-text-label" for="${Dom.TITHING_TEXT_GREETING_ID}">Greeting</label>
        <select id="${Dom.TITHING_TEXT_GREETING_ID}" class="tithing-text-input">${toOptions(Constants.TEXTING_GREETING_OPTIONS)}</select>
      </div>
      <div class="tithing-text-field">
        <label class="tithing-text-label" for="${Dom.TITHING_TEXT_METHOD_ID}">Send texts with</label>
        <select id="${Dom.TITHING_TEXT_METHOD_ID}" class="tithing-text-input">${toOptions(Constants.TEXTING_METHOD_OPTIONS)}</select>
        <span class="tithing-text-help">${escapeHtml(Constants.TEXTING_METHOD_HELP)}</span>
      </div>
      <div class="tithing-text-field">
        <label class="tithing-text-label" for="${Dom.TITHING_TEXT_RESET_MODE_ID}">Remember who was texted</label>
        <select id="${Dom.TITHING_TEXT_RESET_MODE_ID}" class="tithing-text-input">
          <option value="annual">Until a yearly reset date</option>
          <option value="pageLoad">Until the page reloads</option>
        </select>
        <div id="${Dom.TITHING_TEXT_RESET_DATE_ROW_ID}" class="tithing-text-row">
          <select id="${Dom.TITHING_TEXT_RESET_MONTH_ID}" class="tithing-text-input" aria-label="Reset month">${monthOptions}</select>
          <input id="${Dom.TITHING_TEXT_RESET_DAY_ID}" class="tithing-text-input tithing-text-day" type="number" min="1" max="${Constants.TITHING_MAX_DAY_OF_MONTH}" aria-label="Reset day" />
        </div>
      </div>
      <div class="tithing-text-field">
        <label class="tithing-text-label" for="${Dom.TITHING_TEXT_UNIT_ID}">Unit number (optional)</label>
        <input id="${Dom.TITHING_TEXT_UNIT_ID}" class="tithing-text-input" type="text" inputmode="numeric" autocomplete="off" />
        <span class="tithing-text-help">Only needed if LCR Tools says it could not find your unit.</span>
      </div>
      <div class="tithing-text-field">
        <span class="tithing-text-label">Preview</span>
        <div id="${Dom.TITHING_TEXT_PREVIEW_ID}" class="tithing-text-preview"></div>
      </div>
      <div class="tithing-text-actions">
        <button id="${Dom.TITHING_TEXT_SAVE_ID}" class="settings-action-button" type="button">Save</button>
        <button id="${Dom.TITHING_TEXT_CLEAR_ID}" class="settings-action-button clear-cache-danger" type="button">Clear Texted Marks</button>
      </div>
    </div>
  `;
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds escaped option tags for a select. */
function toOptions(options: readonly Types.SelectOption[]): string {
  return options
    .map(({ value, label }) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`)
    .join('');
}
