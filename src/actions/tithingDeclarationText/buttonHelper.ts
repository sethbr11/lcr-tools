/**
 * Renders each row's Text cell and the copy-mode popover.
 * Member data never goes into DOM attributes: cell signatures are kept in a WeakMap.
 */

import { copyToClipboard, formatTextedDate } from './messageHelper';
import { Constants, Dom, Types } from './types';
import { showToast } from './utils';

/** Last rendered signature per cell, so unchanged cells are not rebuilt. */
const cellSignatures = new WeakMap<HTMLTableCellElement, string>();

/** Removes the open popover's document listeners. */
let popoverCleanup: Types.CleanupFn | null = null;

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Renders a row's Text cell for its decision. Unchanged cells are left alone so focus and
 * hover state survive re-renders.
 *
 * @param cell - The row's Text cell.
 * @param decision - What the cell should show.
 * @param textedAt - ISO time the household was last texted this cycle, or null.
 * @param handlers - Handlers for the Text button and the × that removes a texted mark.
 */
export function renderRowCell(
  cell: HTMLTableCellElement,
  decision: Types.RowDecision,
  textedAt: string | null,
  handlers: Types.RowCellHandlers
): void {
  const signature = buildSignature(decision, textedAt);
  if (cellSignatures.get(cell) === signature) return;
  cellSignatures.set(cell, signature);
  cell.replaceChildren();
  cell.setAttribute(Dom.TITHING_STATE_ATTR, textedAt ? Dom.TITHING_TEXTED_STATE : decision.kind);

  if (decision.kind === 'text') {
    cell.appendChild(
      textedAt
        ? buildTextedGroup(decision, textedAt, handlers)
        : buildTextButton(decision, null, handlers.onText)
    );
  }
  if (decision.kind === 'loading') {
    cell.appendChild(buildMutedLabel(Constants.TITHING_LOADING_LABEL, ''));
  }
  if (decision.kind === 'unavailable') {
    cell.appendChild(buildMutedLabel(Constants.TITHING_NO_NUMBER_LABEL, decision.reason));
  }
}

/**
 * Shows a popover with the number and message, each with a Copy button (copy texting mode).
 *
 * @param anchor - Button the popover is placed next to.
 * @param phoneDisplay - Number to show and copy.
 * @param message - Message to show and copy.
 */
export function showCopyPopover(anchor: HTMLElement, phoneDisplay: string, message: string): void {
  removeCopyPopover();
  const popover = document.createElement('div');
  popover.id = Dom.TITHING_POPOVER_ID;
  popover.setAttribute('role', 'dialog');
  Object.assign(popover.style, Dom.TITHING_POPOVER_STYLE);
  popover.style.width = `${Dom.TITHING_POPOVER_WIDTH_PX}px`;

  const title = document.createElement('div');
  title.textContent = Constants.TITHING_POPOVER_TITLE;
  Object.assign(title.style, Dom.TITHING_POPOVER_TITLE_STYLE);
  popover.append(
    title,
    ...buildCopySection(phoneDisplay, Constants.TITHING_COPY_NUMBER_LABEL),
    ...buildCopySection(message, Constants.TITHING_COPY_MESSAGE_LABEL)
  );

  const close = buildPopoverButton(Constants.TITHING_CLOSE_LABEL, removeCopyPopover);
  popover.appendChild(close);
  document.body.appendChild(popover);
  positionPopover(popover, anchor);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') removeCopyPopover();
  };
  const onPointerDown = (event: MouseEvent): void => {
    const target = event.target as Node | null;
    if (target && !popover.contains(target) && !anchor.contains(target)) removeCopyPopover();
  };
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('mousedown', onPointerDown, true);
  popoverCleanup = () => {
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('mousedown', onPointerDown, true);
  };
}

/** Removes the copy popover and its listeners, if open. */
export function removeCopyPopover(): void {
  popoverCleanup?.();
  popoverCleanup = null;
  document.getElementById(Dom.TITHING_POPOVER_ID)?.remove();
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds the signature that decides whether a cell must be rebuilt. */
function buildSignature(decision: Types.RowDecision, textedAt: string | null): string {
  if (decision.kind === 'unavailable') return `unavailable|${decision.reason}`;
  if (decision.kind !== 'text') return decision.kind;
  const { recipient } = decision;
  return [
    decision.kind,
    decision.rowKey,
    recipient.uuid,
    recipient.phoneDial,
    recipient.firstName,
    recipient.lastName,
    recipient.gender,
    textedAt,
  ].join('|');
}

/** Builds a texted household's "Texted ✓ date" button with the × that removes the mark. */
function buildTextedGroup(
  decision: Types.TextDecision,
  textedAt: string,
  handlers: Types.RowCellHandlers
): HTMLSpanElement {
  const group = document.createElement('span');
  Object.assign(group.style, Dom.TITHING_TEXTED_GROUP_STYLE);

  const unmark = document.createElement('button');
  unmark.type = 'button';
  unmark.textContent = Constants.TITHING_UNMARK_LABEL;
  unmark.title = Constants.TITHING_UNMARK_TITLE;
  unmark.setAttribute('aria-label', Constants.TITHING_UNMARK_TITLE);
  Object.assign(unmark.style, Dom.TITHING_UNMARK_BUTTON_STYLE);
  unmark.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    unmark.disabled = true;
    handlers.onUnmark(decision);
  });

  group.append(buildTextButton(decision, textedAt, handlers.onText), unmark);
  return group;
}

/** Builds the Text (or "Texted ✓ date") button. */
function buildTextButton(
  decision: Types.TextDecision,
  textedAt: string | null,
  onClick: Types.TextClickHandler
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  const date = textedAt ? formatTextedDate(textedAt) : '';
  button.textContent = date
    ? `${Constants.TITHING_TEXTED_LABEL_PREFIX}${date}`
    : Constants.TITHING_BUTTON_LABEL;
  button.title = date
    ? `${Constants.TITHING_TEXTED_TITLE_PREFIX}${date}${Constants.TITHING_TEXTED_TITLE_SUFFIX}`
    : Constants.TITHING_BUTTON_TITLE;
  Object.assign(button.style, date ? Dom.TITHING_TEXTED_BUTTON_STYLE : Dom.TITHING_BUTTON_STYLE);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick(decision, button);
  });
  return button;
}

/** Builds a muted label with an optional tooltip. */
function buildMutedLabel(text: string, tooltip: string): HTMLSpanElement {
  const label = document.createElement('span');
  label.textContent = text;
  if (tooltip) label.title = tooltip;
  Object.assign(label.style, Dom.TITHING_MUTED_STYLE);
  return label;
}

/** Builds a popover button. */
function buildPopoverButton(text: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  Object.assign(button.style, Dom.TITHING_POPOVER_BUTTON_STYLE);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return button;
}

/** Builds a selectable text block followed by its Copy button row. */
function buildCopySection(text: string, buttonLabel: string): HTMLElement[] {
  const block = document.createElement('div');
  block.textContent = text;
  Object.assign(block.style, Dom.TITHING_POPOVER_TEXT_STYLE);

  const row = document.createElement('div');
  Object.assign(row.style, Dom.TITHING_POPOVER_ROW_STYLE);
  const button = buildPopoverButton(buttonLabel, () => {
    void copyToClipboard(text).then((copied) => {
      if (!copied) {
        selectContents(block);
        showToast(Constants.TITHING_COPY_FAILED_TOAST, { type: 'warning' });
        return;
      }
      button.textContent = Constants.TITHING_COPIED_LABEL;
      window.setTimeout(() => {
        button.textContent = buttonLabel;
      }, Constants.TITHING_COPIED_RESET_MS);
    });
  });
  row.appendChild(button);
  return [block, row];
}

/** Selects an element's text so it can be copied by hand. */
function selectContents(element: HTMLElement): void {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
}

/** Places the popover below the anchor (above when there is no room), inside the viewport. */
function positionPopover(popover: HTMLElement, anchor: HTMLElement): void {
  const rect = anchor.getBoundingClientRect();
  const edge = Dom.TITHING_POPOVER_EDGE_PX;
  const maxLeft = window.innerWidth - Dom.TITHING_POPOVER_WIDTH_PX - edge;
  const left = Math.max(edge, Math.min(rect.right - Dom.TITHING_POPOVER_WIDTH_PX, maxLeft));
  const below = rect.bottom + Dom.TITHING_POPOVER_OFFSET_PX;
  const above = rect.top - Dom.TITHING_POPOVER_OFFSET_PX - popover.offsetHeight;
  const fitsBelow = below + popover.offsetHeight <= window.innerHeight - edge;
  popover.style.left = `${left}px`;
  popover.style.top = `${Math.max(edge, fitsBelow ? below : above)}px`;
}
