/**
 * Copy-mode popover: shows a phone number and message, each with a Copy button, for browsers
 * where sms: links do not open a messaging app.
 */

import { copyToClipboard } from '../ui/clipboardUtils';
import { showToast } from '../ui/uiUtils';
import { Constants, Dom, Types } from '../types';

/** Removes the open popover's document listeners. */
let popoverCleanup: Types.CleanupFn | null = null;

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Shows a popover with the number and message, each with a Copy button.
 *
 * @param anchor - Button the popover is placed next to.
 * @param title - Popover title.
 * @param phoneDisplay - Number to show and copy.
 * @param message - Message to show and copy.
 */
export function showCopyPopover(
  anchor: HTMLElement,
  title: string,
  phoneDisplay: string,
  message: string
): void {
  removeCopyPopover();
  const popover = document.createElement('div');
  popover.id = Dom.TEXTING_POPOVER_ID;
  popover.setAttribute(Dom.TEXTING_UI_ATTR, '');
  popover.setAttribute('role', 'dialog');
  Object.assign(popover.style, Dom.TEXTING_POPOVER_STYLE);
  popover.style.width = `${Dom.TEXTING_POPOVER_WIDTH_PX}px`;

  const heading = document.createElement('div');
  heading.textContent = title;
  Object.assign(heading.style, Dom.TEXTING_POPOVER_TITLE_STYLE);
  popover.append(
    heading,
    ...buildCopySection(phoneDisplay, Constants.TEXTING_COPY_NUMBER_LABEL),
    ...buildCopySection(message, Constants.TEXTING_COPY_MESSAGE_LABEL)
  );

  popover.appendChild(buildPopoverButton(Constants.TEXTING_CLOSE_LABEL, removeCopyPopover));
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
  document.getElementById(Dom.TEXTING_POPOVER_ID)?.remove();
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds a popover button. */
function buildPopoverButton(text: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  Object.assign(button.style, Dom.TEXTING_POPOVER_BUTTON_STYLE);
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
  Object.assign(block.style, Dom.TEXTING_POPOVER_TEXT_STYLE);

  const row = document.createElement('div');
  Object.assign(row.style, Dom.TEXTING_POPOVER_ROW_STYLE);
  const button = buildPopoverButton(buttonLabel, () => {
    void copyToClipboard(text).then((copied) => {
      if (!copied) {
        selectContents(block);
        showToast(Constants.TEXTING_COPY_FAILED_TOAST, { type: 'warning' });
        return;
      }
      button.textContent = Constants.TEXTING_COPIED_LABEL;
      window.setTimeout(() => {
        button.textContent = buttonLabel;
      }, Constants.TEXTING_COPIED_RESET_MS);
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
  const edge = Dom.TEXTING_POPOVER_EDGE_PX;
  const maxLeft = window.innerWidth - Dom.TEXTING_POPOVER_WIDTH_PX - edge;
  const left = Math.max(edge, Math.min(rect.right - Dom.TEXTING_POPOVER_WIDTH_PX, maxLeft));
  const below = rect.bottom + Dom.TEXTING_POPOVER_OFFSET_PX;
  const above = rect.top - Dom.TEXTING_POPOVER_OFFSET_PX - popover.offsetHeight;
  const fitsBelow = below + popover.offsetHeight <= window.innerHeight - edge;
  popover.style.left = `${left}px`;
  popover.style.top = `${Math.max(edge, fitsBelow ? below : above)}px`;
}
