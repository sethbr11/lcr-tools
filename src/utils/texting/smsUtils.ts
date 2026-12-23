/**
 * Hands a finished text message to the messaging app (sms: link) or the copy-mode popover.
 * Shared by Tithing Declaration Texts and Text Campaigns.
 */

import { copyToClipboard } from '../ui/clipboardUtils';
import { showToast } from '../ui/uiUtils';
import { Constants, Regex, Types } from '../types';
import { showCopyPopover } from './copyPopoverUtils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Sends a text the way the user chose: opens the messaging app with the message filled in (also
 * copying it), or shows the copy-mode popover. Must run inside the click handler so the browser
 * treats the link and the copy as user initiated.
 *
 * @param anchor - Clicked button (the popover is placed next to it).
 * @param delivery - Number, message, texting method, and popover title.
 */
export function deliverText(anchor: HTMLElement, delivery: Types.TextDelivery): void {
  if (resolveTextingMethod(delivery.method) !== 'sms') {
    showCopyPopover(anchor, delivery.popoverTitle, delivery.phoneDisplay, delivery.message);
    return;
  }
  const copied = copyToClipboard(delivery.message);
  openSmsLink(buildSmsUrl(delivery.phoneDial, delivery.message));
  void copied.then((ok) =>
    showToast(ok ? Constants.TEXTING_SENT_TOAST : Constants.TEXTING_SENT_NO_COPY_TOAST, {
      type: 'success',
      duration: Constants.TEXTING_TOAST_DURATION_MS,
    })
  );
}

/**
 * Builds an sms: link that opens a new message to a number with the body filled in.
 *
 * @param phoneDial - Dialable number.
 * @param body - Message text.
 * @returns The sms: URL.
 */
export function buildSmsUrl(phoneDial: string, body: string): string {
  return `${Constants.TEXTING_SMS_SCHEME}${phoneDial}${Constants.TEXTING_SMS_BODY_PARAM}${encodeURIComponent(body)}`;
}

/**
 * Opens an sms: link through a temporary anchor, which browsers hand to the messaging app.
 *
 * @param url - sms: URL.
 */
export function openSmsLink(url: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/**
 * Resolves the "auto" texting method: sms: links on macOS, copy mode elsewhere.
 *
 * @param method - Texting method setting.
 * @param platform - Platform string.
 * @returns Concrete method.
 */
export function resolveTextingMethod(
  method: Types.TextingMethod,
  platform: string = getPlatform()
): Types.ResolvedTextingMethod {
  if (method !== 'auto') return method;
  return Regex.MAC_PLATFORM.test(platform) ? 'sms' : 'copy';
}

/**
 * Reads the operating system platform from the browser.
 *
 * @param nav - Navigator (injectable for tests).
 * @returns Platform string, or the user agent when no platform is reported.
 */
export function getPlatform(nav: Types.NavigatorWithUserAgentData = navigator): string {
  return nav.userAgentData?.platform || nav.platform || nav.userAgent || '';
}

/**
 * Reads a stored texting method, falling back to the default.
 *
 * @param value - Raw stored value.
 * @returns A supported texting method.
 */
export function normalizeTextingMethod(value: unknown): Types.TextingMethod {
  if (value === 'auto' || value === 'sms' || value === 'copy') return value;
  return Constants.TEXTING_DEFAULT_TEXTING_METHOD;
}

/**
 * Reduces a displayed phone number to what an sms: link needs (digits and a leading +).
 *
 * @param display - Phone number as shown, such as "(555) 555-0101".
 * @returns Dialable number, or an empty string when there are no digits.
 */
export function toDialNumber(display: string): string {
  return display.replace(Regex.PHONE_DIAL_STRIP, '');
}
