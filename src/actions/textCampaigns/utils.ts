/**
 * Utilities for the Text Campaigns action: the global utilities plus select helpers shared by
 * the panel and the editor.
 */

import { Dom, Types } from './types';
import { createStyledElement } from '@/utils';

export * from '@/utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Replaces a select's options with the given choices.
 *
 * @param select - Select element to fill.
 * @param choices - Choices in display order.
 */
export function fillSelect(
  select: HTMLSelectElement,
  choices: readonly Types.SelectOption[]
): void {
  select.replaceChildren(
    ...choices.map((choice) => {
      const option = document.createElement('option');
      option.value = choice.value;
      option.textContent = choice.label;
      return option;
    })
  );
}

/**
 * Builds a select with a drawn chevron, so the arrow sits the same on every page and browser
 * instead of wherever the page's own select styles put it.
 *
 * @param id - Select element ID.
 * @param style - Styles added to the shared select styles (padding, font size).
 * @returns The wrapper to place in the layout and the select inside it.
 */
export function buildChevronSelect(
  id: string,
  style: Partial<CSSStyleDeclaration>
): Types.ChevronSelect {
  const select = createStyledElement('select', { ...Dom.CAMPAIGN_SELECT_BASE_STYLE, ...style });
  select.id = id;
  const wrapper = createStyledElement('div', Dom.CAMPAIGN_SELECT_WRAP_STYLE);
  wrapper.append(select, buildChevronIcon());
  return { wrapper, select };
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Draws the chevron as a small SVG centered on the select's right side. */
function buildChevronIcon(): SVGSVGElement {
  const svg = document.createElementNS(Dom.CAMPAIGN_SVG_NAMESPACE, 'svg');
  setAttributes(svg, Dom.CAMPAIGN_CHEVRON_SVG_ATTRS);
  Object.assign(svg.style, Dom.CAMPAIGN_SELECT_CHEVRON_STYLE);
  const path = document.createElementNS(Dom.CAMPAIGN_SVG_NAMESPACE, 'path');
  setAttributes(path, Dom.CAMPAIGN_CHEVRON_PATH_ATTRS);
  svg.appendChild(path);
  return svg;
}

/** Sets several attributes on an element. */
function setAttributes(element: Element, attributes: Readonly<Record<string, string>>): void {
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
}
