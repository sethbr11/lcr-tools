/**
 * Renders the cells of an injected Text column: the Text button, the "Texted ✓ date" button with
 * its × that removes the mark, and muted labels. Member data never goes into DOM attributes:
 * cell signatures are kept in a WeakMap.
 */

import { Constants, Dom, Types } from '../types';
import { formatTextedDate } from './messageUtils';

/** Last rendered signature per cell, so unchanged cells are not rebuilt. */
const cellSignatures = new WeakMap<HTMLTableCellElement, string>();

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Renders a row's Text cell. Unchanged cells are left alone so focus and hover state survive
 * re-renders.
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
  cell.replaceChildren();
  const texted = view.kind === 'text' && view.textedAt;
  cell.setAttribute(Dom.TEXTING_STATE_ATTR, texted ? Dom.TEXTING_TEXTED_STATE : view.kind);

  if (view.kind === 'text') {
    cell.appendChild(
      view.textedAt
        ? buildTextedGroup(view.textedAt, handlers)
        : buildTextButton(view.title, null, handlers.onText)
    );
    if (view.note) cell.appendChild(buildNote(view.note));
  }
  if (view.kind === 'loading') {
    cell.appendChild(buildMutedLabel(Constants.TEXTING_LOADING_LABEL, ''));
  }
  if (view.kind === 'unavailable') {
    cell.appendChild(buildMutedLabel(Constants.TEXTING_NO_NUMBER_LABEL, view.reason));
  }
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds the signature that decides whether a cell must be rebuilt. */
function buildSignature(view: Types.CellView): string {
  if (view.kind === 'unavailable') return `${view.kind}|${view.reason}`;
  if (view.kind !== 'text') return view.kind;
  return [view.kind, view.signature, view.title, view.textedAt, view.note].join('|');
}

/** Builds a texted row's "Texted ✓ date" button with the × that removes the mark. */
function buildTextedGroup(textedAt: string, handlers: Types.TextCellHandlers): HTMLSpanElement {
  const group = document.createElement('span');
  Object.assign(group.style, Dom.TEXTING_TEXTED_GROUP_STYLE);

  const unmark = document.createElement('button');
  unmark.type = 'button';
  unmark.textContent = Constants.TEXTING_UNMARK_LABEL;
  unmark.title = Constants.TEXTING_UNMARK_TITLE;
  unmark.setAttribute('aria-label', Constants.TEXTING_UNMARK_TITLE);
  Object.assign(unmark.style, Dom.TEXTING_UNMARK_BUTTON_STYLE);
  unmark.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    unmark.disabled = true;
    handlers.onUnmark();
  });

  group.append(buildTextButton('', textedAt, handlers.onText), unmark);
  return group;
}

/** Builds the Text (or "Texted ✓ date") button. */
function buildTextButton(
  title: string,
  textedAt: string | null,
  onClick: Types.TextCellHandlers['onText']
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  const date = textedAt ? formatTextedDate(textedAt) : '';
  button.textContent = date
    ? `${Constants.TEXTING_TEXTED_LABEL_PREFIX}${date}`
    : Constants.TEXTING_BUTTON_LABEL;
  button.title = date
    ? `${Constants.TEXTING_TEXTED_TITLE_PREFIX}${date}${Constants.TEXTING_TEXTED_TITLE_SUFFIX}`
    : title;
  Object.assign(button.style, date ? Dom.TEXTING_TEXTED_BUTTON_STYLE : Dom.TEXTING_BUTTON_STYLE);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick(button);
  });
  return button;
}

/** Builds a muted label with an optional tooltip. */
function buildMutedLabel(text: string, tooltip: string): HTMLSpanElement {
  const label = document.createElement('span');
  label.textContent = text;
  if (tooltip) label.title = tooltip;
  Object.assign(label.style, Dom.TEXTING_MUTED_STYLE);
  return label;
}

/** Builds the short note shown under a Text button. */
function buildNote(text: string): HTMLSpanElement {
  const note = document.createElement('span');
  note.textContent = text;
  Object.assign(note.style, Dom.TEXTING_NOTE_STYLE);
  return note;
}
