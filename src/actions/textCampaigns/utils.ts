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
  wrapper.append(select, createStyledElement('span', Dom.CAMPAIGN_SELECT_CHEVRON_STYLE));
  return { wrapper, select };
}
