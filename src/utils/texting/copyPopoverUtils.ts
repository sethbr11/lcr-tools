/**
 * Copy-mode popover: shows a phone number and message, each with a Copy button, for browsers
 * where sms: links do not open a messaging app.
 */

import { copyToClipboard } from '../ui/clipboardUtils';
import { createStyledButton, createStyledElement } from '../ui/htmlUtils';
import { showToast } from '../ui/uiUtils';
import { Constants, Dom, Types } from '../types';

/** Removes the open popover's document listeners. */
let popoverCleanup: Types.CleanupFn | null = null;

/** Button the open popover belongs to, so focus can return to it on close. */
let popoverAnchor: HTMLElement | null = null;

/** Text cell holding the anchor, whose new button gets focus if the anchor was redrawn. */
let popoverCell: Element | null = null;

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
  const popover = createStyledElement('div', Dom.TEXTING_POPOVER_STYLE);
  popover.id = Dom.TEXTING_POPOVER_ID;
  popover.setAttribute(Dom.TEXTING_UI_ATTR, '');
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-labelledby', Dom.TEXTING_POPOVER_TITLE_ID);
  popover.style.width = `${Dom.TEXTING_POPOVER_WIDTH_PX}px`;

  const heading = createStyledElement('div', Dom.TEXTING_POPOVER_TITLE_STYLE, title);
  heading.id = Dom.TEXTING_POPOVER_TITLE_ID;
  const numberSection = buildCopySection(
    phoneDisplay,
    Constants.TEXTING_COPY_NUMBER_LABEL,
    Dom.TEXTING_POPOVER_NUMBER_STYLE
  );
  popover.append(
    heading,
    createStyledElement(
      'div',
      Dom.TEXTING_POPOVER_NOTE_STYLE,
      Constants.TEXTING_POPOVER_MARKED_NOTE
    ),
    ...numberSection,
    ...buildCopySection(message, Constants.TEXTING_COPY_MESSAGE_LABEL)
  );

  popover.appendChild(buildPopoverButton(Constants.TEXTING_CLOSE_LABEL, removeCopyPopover));
  document.body.appendChild(popover);
  positionPopover(popover, anchor);
  popoverAnchor = anchor;
  popoverCell = anchor.closest(`[${Dom.TEXTING_COLUMN_ATTR}]`);
  numberSection[1].querySelector('button')?.focus();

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
  const popover = document.getElementById(Dom.TEXTING_POPOVER_ID);
  const returnFocus = popover?.contains(document.activeElement) === true;
  popover?.remove();
  if (returnFocus) {
    const target = popoverAnchor?.isConnected
      ? popoverAnchor
      : popoverCell?.querySelector('button');
    target?.focus();
  }
  popoverAnchor = null;
  popoverCell = null;
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Builds a popover button. */
function buildPopoverButton(text: string, onClick: () => void): HTMLButtonElement {
  return createStyledButton(text, Dom.TEXTING_POPOVER_BUTTON_STYLE, onClick);
}

/** Builds a selectable text block (with any extra styles) followed by its Copy button row. */
function buildCopySection(
  text: string,
  buttonLabel: string,
  extraStyle: Partial<CSSStyleDeclaration> = {}
): HTMLElement[] {
  const block = createStyledElement(
    'div',
    { ...Dom.TEXTING_POPOVER_TEXT_STYLE, ...extraStyle },
    text
  );
  const row = createStyledElement('div', Dom.TEXTING_POPOVER_ROW_STYLE);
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
