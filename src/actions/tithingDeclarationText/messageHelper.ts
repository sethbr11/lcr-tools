/**
 * Builds the text message and hands it to the messaging app or the clipboard.
 * Also used by the popup settings preview.
 */

import { Constants, Dom, Regex, Types } from './types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Builds the greeting for the person being texted.
 *
 * @param recipient - Recipient names and gender.
 * @param style - Greeting style setting.
 * @returns "Brother Smith"/"Sister Smith", or the first name when gender is unknown.
 */
export function buildGreeting(
  recipient: Pick<Types.Recipient, 'firstName' | 'lastName' | 'gender'>,
  style: Types.GreetingStyle
): string {
  const fallback = recipient.firstName || recipient.lastName;
  if (style !== 'formal' || !recipient.lastName || !recipient.gender) return fallback;
  if (Regex.MALE_GENDER.test(recipient.gender)) {
    return `${Constants.TITHING_BROTHER_TITLE} ${recipient.lastName}`;
  }
  if (Regex.FEMALE_GENDER.test(recipient.gender)) {
    return `${Constants.TITHING_SISTER_TITLE} ${recipient.lastName}`;
  }
  return fallback;
}

/**
 * Collects the values substituted into the template.
 *
 * @param recipient - Recipient names and gender.
 * @param settings - Current settings.
 * @param year - Declaration year.
 * @returns Template values.
 */
export function buildMessageContext(
  recipient: Pick<Types.Recipient, 'firstName' | 'lastName' | 'gender'>,
  settings: Types.TithingTextSettings,
  year: number
): Types.MessageContext {
  return {
    greeting: buildGreeting(recipient, settings.greetingStyle),
    firstName: recipient.firstName,
    lastName: recipient.lastName,
    year: String(year),
    schedulingLink: settings.schedulingUrl,
  };
}

/**
 * Fills the template. Lines containing {schedulingLink} are dropped when no link is set.
 *
 * @param template - Message template.
 * @param context - Template values.
 * @returns Message text.
 */
export function renderMessage(template: string, context: Types.MessageContext): string {
  const lines = template.split(Regex.NEWLINE);
  const kept = context.schedulingLink
    ? lines
    : lines.filter((line) => !Regex.SCHEDULING_LINK_TOKEN.test(line));
  return kept
    .join('\n')
    .replace(Regex.PLACEHOLDER_TOKEN, (_token, key: keyof Types.MessageContext) => context[key])
    .trim();
}

/**
 * Builds an sms: link that opens a new message to a number with the body filled in.
 *
 * @param phoneDial - Dialable number.
 * @param body - Message text.
 * @returns The sms: URL.
 */
export function buildSmsUrl(phoneDial: string, body: string): string {
  return `${Constants.TITHING_SMS_SCHEME}${phoneDial}${Constants.TITHING_SMS_BODY_PARAM}${encodeURIComponent(body)}`;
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

/**
 * Opens an sms: link through a temporary anchor, which browsers hand to the messaging app.
 * Must run inside the click handler so the browser treats it as user initiated.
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
 * Formats a texted timestamp as a short date such as "Dec 3".
 *
 * @param iso - ISO timestamp.
 * @returns Short local date, or an empty string for invalid input.
 */
export function formatTextedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, Constants.TITHING_TEXTED_DATE_OPTIONS);
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Copies text with a hidden text area and the legacy copy command. */
function copyWithTextArea(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  Object.assign(textarea.style, Dom.TITHING_HIDDEN_TEXTAREA_STYLE);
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
