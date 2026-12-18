/**
 * Utilities for the Text Campaigns action: the global utilities plus a select-filling helper
 * shared by the panel and the editor.
 */

import { Types } from './types';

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
