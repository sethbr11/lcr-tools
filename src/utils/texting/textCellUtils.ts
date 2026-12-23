/**
 * Renders the cells of an injected Text column: the Text button, the "Texted ✓ date" button with
 * its × that removes the mark, and muted labels. Member data never goes into DOM attributes:
 * cell signatures are kept in a WeakMap.
 */

import { createStyledButton, createStyledElement } from '../ui/htmlUtils';
import { Constants, Dom, Types } from '../types';
import { formatTextedDate } from './messageUtils';

/** Last rendered signature per cell, so unchanged cells are not rebuilt. */
const cellSignatures = new WeakMap<HTMLTableCellElement, string>();

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Renders a row's Text cell. Unchanged cells are left alone so focus and hover state survive
 * re-renders; a rebuilt cell that had focus gives it to its new first button.
 *
 * @param cell - The row's Text cell.
 * @param view - What the cell should show.
 * @param handlers - Handlers for the Text button and the × that removes a texted mark.
 */
export function renderTextCell(
  cell: HTMLTableCellElement,
  view: Types.CellView,
  handlers: Types.TextCellHandlers
): void {
  const signature = buildSignature(view);
  if (cellSignatures.get(cell) === signature) return;
  cellSignatures.set(cell, signature);
  const hadFocus = cell.contains(document.activeElement);
  cell.replaceChildren();
  const texted = view.kind === 'text' && view.textedAt;
  cell.setAttribute(Dom.TEXTING_STATE_ATTR, texted ? Dom.TEXTING_TEXTED_STATE : view.kind);

  if (view.kind === 'text') {
    cell.appendChild(
      view.textedAt
        ? buildTextedGroup(view.textedAt, handlers)
        : buildTextButton(view.title, null, handlers.onText)
    );
    if (view.note) cell.appendChild(createStyledElement('span', Dom.TEXTING_NOTE_STYLE, view.note));
  }
  if (view.kind === 'loading') {
    cell.appendChild(buildMutedLabel(Constants.TEXTING_LOADING_LABEL, ''));
  }
  if (view.kind === 'unavailable') {
    cell.appendChild(buildMutedLabel(Constants.TEXTING_NO_NUMBER_LABEL, view.reason));
  }
  if (hadFocus) cell.querySelector('button')?.focus();
}

/**
 * Makes the next render rebuild a cell even if it shows the same thing, for example to re-enable
 * a × whose save failed.
 *
 * @param cell - The row's Text cell.
 */
export function forgetTextCell(cell: HTMLTableCellElement): void {
  cellSignatures.delete(cell);
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds the signature that decides whether a cell must be rebuilt. */
function buildSignature(view: Types.CellView): string {
  if (view.kind === 'unavailable') {
    return [view.kind, view.reason].join(Constants.TEXTING_SIGNATURE_SEPARATOR);
  }
  if (view.kind !== 'text') return view.kind;
  return [view.kind, view.signature, view.title, view.textedAt, view.note].join(
    Constants.TEXTING_SIGNATURE_SEPARATOR
  );
}

/** Builds a texted row's "Texted ✓ date" button with the × that removes the mark. */
function buildTextedGroup(textedAt: string, handlers: Types.TextCellHandlers): HTMLSpanElement {
  const group = createStyledElement('span', Dom.TEXTING_TEXTED_GROUP_STYLE);
  const unmark = createStyledButton(
    Constants.TEXTING_UNMARK_LABEL,
    Dom.TEXTING_UNMARK_BUTTON_STYLE,
    (button) => {
      button.disabled = true;
      handlers.onUnmark();
    }
  );
  unmark.title = Constants.TEXTING_UNMARK_TITLE;
  unmark.setAttribute('aria-label', Constants.TEXTING_UNMARK_TITLE);
  group.append(buildTextButton('', textedAt, handlers.onText), unmark);
  return group;
}

/** Builds the Text (or "Texted ✓ date") button. */
function buildTextButton(
  title: string,
  textedAt: string | null,
  onClick: Types.TextCellHandlers['onText']
): HTMLButtonElement {
  const date = textedAt ? formatTextedDate(textedAt) : '';
  const button = date
    ? createStyledButton(
        `${Constants.TEXTING_TEXTED_LABEL_PREFIX}${date}`,
        Dom.TEXTING_TEXTED_BUTTON_STYLE,
        onClick
      )
    : createStyledButton(Constants.TEXTING_BUTTON_LABEL, Dom.TEXTING_BUTTON_STYLE, onClick);
  button.title = date
    ? `${Constants.TEXTING_TEXTED_TITLE_PREFIX}${date}${Constants.TEXTING_TEXTED_TITLE_SUFFIX}`
    : title;
  return button;
}

/** Builds a muted label with an optional tooltip. */
function buildMutedLabel(text: string, tooltip: string): HTMLSpanElement {
  const label = createStyledElement('span', Dom.TEXTING_MUTED_STYLE, text);
  if (tooltip) label.title = tooltip;
  return label;
}
