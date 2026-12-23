import { afterEach, describe, expect, it, vi } from 'vitest';
import { Constants, Dom } from '@/types';
import {
  buildGreeting,
  buildSmsUrl,
  copyToClipboard,
  deliverText,
  formatTextedDate,
  normalizeGreetingStyle,
  normalizeTextingMethod,
  removeCopyPopover,
  renderMessage,
  resolveTextingMethod,
  toDialNumber,
} from '@/utils';

const JOHN = { firstName: 'John', lastName: 'Smith', gender: 'MALE' };

describe('message building', () => {
  it('greets Brother/Sister by last name, or by first name when gender is unknown', () => {
    expect(buildGreeting(JOHN, 'formal')).toBe('Brother Smith');
    expect(buildGreeting({ ...JOHN, gender: 'F' }, 'formal')).toBe('Sister Smith');
    expect(buildGreeting({ ...JOHN, gender: null }, 'formal')).toBe('John');
    expect(buildGreeting({ ...JOHN, gender: 'X' }, 'formal')).toBe('John');
    expect(buildGreeting(JOHN, 'firstName')).toBe('John');
  });

  it('fills known placeholders and leaves unknown ones as typed', () => {
    const values = { firstName: 'John', link: '' };
    expect(renderMessage('Hi {firstName} {unknown}', values)).toBe('Hi John {unknown}');
  });

  it('drops lines whose optional placeholder is empty, and keeps them when it is set', () => {
    const template = 'Hi {firstName}\nDetails: {link}';
    expect(renderMessage(template, { firstName: 'John', link: '' }, ['link'])).toBe('Hi John');
    expect(
      renderMessage(template, { firstName: 'John', link: 'https://example.com' }, ['link'])
    ).toBe('Hi John\nDetails: https://example.com');
  });

  it('normalizes stored greeting styles and texting methods', () => {
    expect(normalizeGreetingStyle('firstName')).toBe('firstName');
    expect(normalizeGreetingStyle('nickname')).toBe(Constants.TEXTING_DEFAULT_GREETING_STYLE);
    expect(normalizeTextingMethod('copy')).toBe('copy');
    expect(normalizeTextingMethod('carrier-pigeon')).toBe(Constants.TEXTING_DEFAULT_TEXTING_METHOD);
  });
});

describe('sms links', () => {
  it('builds an sms: link with an encoded body', () => {
    expect(buildSmsUrl('+15555550101', 'Hi & bye?\nOk')).toBe(
      'sms:+15555550101?body=Hi%20%26%20bye%3F%0AOk'
    );
  });

  it('resolves automatic texting by platform', () => {
    expect(resolveTextingMethod('auto', 'macOS')).toBe('sms');
    expect(resolveTextingMethod('auto', 'MacIntel')).toBe('sms');
    expect(resolveTextingMethod('auto', 'Windows')).toBe('copy');
    expect(resolveTextingMethod('sms', 'Windows')).toBe('sms');
    expect(resolveTextingMethod('copy', 'macOS')).toBe('copy');
  });

  it('formats a stored day as that same local day', () => {
    expect(formatTextedDate('2026-12-03')).toBe(
      new Date(2026, 11, 3).toLocaleDateString(undefined, Constants.TEXTING_TEXTED_DATE_OPTIONS)
    );
    expect(formatTextedDate('not a date')).toBe('');
  });

  it('reduces a displayed number to a dialable one', () => {
    expect(toDialNumber('(555) 555-0101')).toBe('5555550101');
    expect(toDialNumber('+1 555-555-0101')).toBe('+15555550101');
    expect(toDialNumber('none')).toBe('');
  });

  it('shows the copy popover in copy mode', () => {
    const anchor = document.createElement('button');
    document.body.appendChild(anchor);
    deliverText(anchor, {
      phoneDial: '5555550101',
      phoneDisplay: '555-0101',
      message: 'Hello',
      method: 'copy',
      popoverTitle: 'Text this member',
    });
    const popover = document.querySelector('[role="dialog"]');
    expect(popover?.textContent).toContain('Text this member');
    expect(popover?.textContent).toContain('555-0101');
    expect(popover?.textContent).toContain(Constants.TEXTING_POPOVER_MARKED_NOTE);
    expect(popover?.getAttribute('aria-labelledby')).toBe(Dom.TEXTING_POPOVER_TITLE_ID);
    expect(document.activeElement?.textContent).toBe(Constants.TEXTING_COPY_NUMBER_LABEL);

    removeCopyPopover();
    expect(document.activeElement).toBe(anchor);
    document.body.innerHTML = '';
  });
});

describe('clipboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  });

  it('uses the Clipboard API when available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    expect(await copyToClipboard('hello')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('falls back to the copy command when the Clipboard API is blocked', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const execCommand = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true });
    expect(await copyToClipboard('hello')).toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).toBeNull();
  });
});
