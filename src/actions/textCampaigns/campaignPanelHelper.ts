/**
 * The campaign panel: a small dock fixed to the corner of the page, outside LCR's React tree.
 * It holds the campaign picker, New, Edit, and Reset marks, and a status line with the page's
 * texted count or what the user needs to do next.
 */

import { Constants, Dom, Types } from './types';
import {
  buildChevronSelect,
  createStyledButton,
  createStyledElement,
  fillSelect,
  replaceTemplate,
} from './utils';

/** The mounted panel's elements, or null when no panel is mounted. */
let elements: Types.PanelElements | null = null;

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Adds the panel to the page and wires its controls. Replaces any panel already mounted.
 *
 * @param handlers - Handlers for the panel's controls.
 */
export function mountCampaignPanel(handlers: Types.PanelHandlers): void {
  removeCampaignPanel();
  const root = createStyledElement('div', Dom.CAMPAIGN_PANEL_STYLE);
  root.id = Dom.CAMPAIGN_PANEL_ID;
  root.setAttribute(Dom.TEXTING_UI_ATTR, '');
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', Constants.CAMPAIGN_PANEL_TITLE);

  const toggle = createStyledButton(
    Constants.CAMPAIGN_COLLAPSE_LABEL,
    Dom.CAMPAIGN_TOGGLE_STYLE,
    () => handlers.onToggle()
  );
  toggle.id = Dom.CAMPAIGN_TOGGLE_BUTTON_ID;
  const header = createStyledElement('div', Dom.CAMPAIGN_PANEL_HEADER_STYLE);
  header.append(
    createStyledElement('span', Dom.CAMPAIGN_PANEL_TITLE_STYLE, Constants.CAMPAIGN_PANEL_TITLE),
    toggle
  );

  const { wrapper: picker, select } = buildChevronSelect(
    Dom.CAMPAIGN_SELECT_ID,
    Dom.CAMPAIGN_SELECT_STYLE
  );
  select.setAttribute('aria-label', Constants.CAMPAIGN_SELECT_LABEL);
  select.addEventListener('change', () => handlers.onSelect(select.value));

  const edit = buildPanelButton(Dom.CAMPAIGN_EDIT_BUTTON_ID, Constants.CAMPAIGN_EDIT_LABEL, () =>
    handlers.onEdit()
  );
  const reset = buildPanelButton(Dom.CAMPAIGN_RESET_BUTTON_ID, Constants.CAMPAIGN_RESET_LABEL, () =>
    handlers.onReset()
  );
  const newButton = buildPanelButton(Dom.CAMPAIGN_NEW_BUTTON_ID, Constants.CAMPAIGN_NEW_LABEL, () =>
    handlers.onNew()
  );

  const pickerRow = createStyledElement('div', Dom.CAMPAIGN_PANEL_ROW_STYLE);
  pickerRow.append(picker);
  const buttonRow = createStyledElement('div', Dom.CAMPAIGN_PANEL_ROW_STYLE);
  buttonRow.append(newButton, edit, reset);
  const status = createStyledElement('div', Dom.CAMPAIGN_STATUS_STYLE);
  status.id = Dom.CAMPAIGN_STATUS_ID;
  status.setAttribute('role', 'status');
  const body = createStyledElement('div', Dom.CAMPAIGN_PANEL_BODY_STYLE);
  body.append(pickerRow, buttonRow, status);

  root.append(header, body);
  document.body.appendChild(root);
  elements = { root, body, toggle, select, edit, reset, status, optionsSignature: '' };
}

/**
 * Shows the latest campaigns, selection, and status. The picker is rebuilt only when the
 * campaign list changes, so an open picker is not disturbed.
 *
 * @param view - What the panel should show.
 */
export function updateCampaignPanel(view: Types.PanelView): void {
  if (!elements) return;
  if (!elements.root.isConnected) document.body.appendChild(elements.root);
  const { store } = view;
  const campaigns = store?.campaigns ?? [];

  const signature = campaigns.map((campaign) => `${campaign.id}:${campaign.name}`).join('\n');
  if (signature !== elements.optionsSignature || elements.select.options.length === 0) {
    elements.optionsSignature = signature;
    const options: Types.SelectOption[] = [
      { value: '', label: Constants.CAMPAIGN_NONE_OPTION },
      ...campaigns.map((campaign) => ({ value: campaign.id, label: campaign.name })),
    ];
    fillSelect(elements.select, options);
  }
  elements.select.value = store?.activeId ?? '';
  elements.select.disabled = !store || campaigns.length === 0;
  elements.edit.disabled = !store?.activeId;
  elements.reset.disabled = !store?.activeId;

  const collapsed = store?.panelCollapsed === true;
  elements.body.style.display = collapsed ? 'none' : '';
  elements.toggle.textContent = collapsed
    ? Constants.CAMPAIGN_EXPAND_LABEL
    : Constants.CAMPAIGN_COLLAPSE_LABEL;
  elements.toggle.title = collapsed
    ? Constants.CAMPAIGN_EXPAND_TITLE
    : Constants.CAMPAIGN_COLLAPSE_TITLE;
  elements.toggle.setAttribute('aria-expanded', String(!collapsed));
  elements.status.textContent = describeStatus(view);
}

/** Removes the panel, if mounted. */
export function removeCampaignPanel(): void {
  elements?.root.remove();
  elements = null;
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds one of the panel's outlined buttons. */
function buildPanelButton(id: string, label: string, onClick: () => void): HTMLButtonElement {
  const button = createStyledButton(label, Dom.TEXTING_POPOVER_BUTTON_STYLE, onClick);
  button.id = id;
  return button;
}

/** Returns the status line text for a view. */
function describeStatus(view: Types.PanelView): string {
  switch (view.status) {
    case 'loading':
      return Constants.CAMPAIGN_STATUS_LOADING;
    case 'noCampaigns':
      return Constants.CAMPAIGN_STATUS_NO_CAMPAIGNS;
    case 'choose':
      return Constants.CAMPAIGN_STATUS_CHOOSE;
    case 'waiting':
      return Constants.CAMPAIGN_STATUS_WAITING;
    case 'missingPhone':
      return Constants.CAMPAIGN_STATUS_MISSING_PHONE;
    case 'phoneHidden':
      return Constants.CAMPAIGN_STATUS_PHONE_HIDDEN;
    case 'ready': {
      const { texted, total, missing } = view.counts;
      const count = replaceTemplate(Constants.CAMPAIGN_STATUS_COUNT, { texted, total });
      if (missing === 0) return count;
      return `${count}${replaceTemplate(Constants.CAMPAIGN_STATUS_MISSING_SUFFIX, { missing })}`;
    }
  }
}
