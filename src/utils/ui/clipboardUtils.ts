/**
 * Clipboard helper shared by texting features and the DOM anonymizer.
 */

import { Dom } from '../types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Copies text to the clipboard, falling back to a hidden text area when the Clipboard API is
 * unavailable or blocked by the page.
 *
 * @param text - Text to copy.
 * @returns Promise resolving to true when copied.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to the legacy copy command below
  }
  return copyWithTextArea(text);
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Copies text with a hidden text area and the legacy copy command. */
function copyWithTextArea(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  Object.assign(textarea.style, Dom.CLIPBOARD_TEXTAREA_STYLE);
  document.body.appendChild(textarea);
  try {
    textarea.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}
