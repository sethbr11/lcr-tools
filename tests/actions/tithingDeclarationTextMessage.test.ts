import { beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { buildTithingMessage } from '@/actions/tithingDeclarationText/messageHelper';
import {
  getDefaultTithingTextSettings,
  normalizeTithingTextSettings,
} from '@/actions/tithingDeclarationText/settingsStorage';
import {
  computeResetBoundary,
  hashLogKey,
  loadTextedLog,
  pruneLog,
  recordTexted,
  removeTexted,
} from '@/actions/tithingDeclarationText/textedLogHelper';
import { Constants } from '@/actions/tithingDeclarationText/types';
import { mockExtensionStorage } from '../helpers/tithingFixtures';

const JOHN = { firstName: 'John', lastName: 'Smith', gender: 'MALE' };

describe('tithing message', () => {
  it('fills placeholders and drops the scheduling line without a link', () => {
    const settings = getDefaultTithingTextSettings();
    const withoutLink = buildTithingMessage(JOHN, settings, 2026);
    expect(withoutLink).toMatch(/^Hi Brother Smith! /);
    expect(withoutLink).not.toMatch(/schedulingLink|pick a time/);

    const linked = { ...settings, schedulingUrl: 'https://example.com/book' };
    const withLink = buildTithingMessage(JOHN, linked, 2026);
    expect(withLink).toMatch(/pick a time here: https:\/\/example\.com\/book$/);

    const custom = { ...settings, template: '{firstName} {lastName} {year} {unknown}' };
    expect(buildTithingMessage(JOHN, custom, 2026)).toBe('John Smith 2026 {unknown}');
  });
});

describe('settings normalization', () => {
  it('replaces invalid values with defaults', () => {
    const settings = normalizeTithingTextSettings({
      template: '   ',
      schedulingUrl: 'javascript:alert(1)',
      greetingStyle: 'nickname',
      textingMethod: 'carrier-pigeon',
      resetMode: 'never',
      resetMonth: 13,
      resetDay: '0',
      unitNumber: '12a45',
    });
    expect(settings).toEqual(getDefaultTithingTextSettings());
  });

  it('keeps valid values, including numeric strings from form inputs', () => {
    const settings = normalizeTithingTextSettings({
      template: 'Hi {greeting}',
      schedulingUrl: ' https://example.com/book ',
      greetingStyle: 'firstName',
      textingMethod: 'copy',
      resetMode: 'pageLoad',
      resetMonth: '2',
      resetDay: '29',
      unitNumber: '12345',
    });
    expect(settings).toEqual({
      template: 'Hi {greeting}',
      schedulingUrl: 'https://example.com/book',
      greetingStyle: 'firstName',
      textingMethod: 'copy',
      resetMode: 'pageLoad',
      resetMonth: 2,
      resetDay: 29,
      unitNumber: '12345',
    });
  });
});

describe('texted log', () => {
  const annual = getDefaultTithingTextSettings();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('uses the most recent Jan 15 reset by default', () => {
    expect(computeResetBoundary(new Date(2026, 11, 2), 1, 15)).toEqual(new Date(2026, 0, 15));
    expect(computeResetBoundary(new Date(2027, 0, 14), 1, 15)).toEqual(new Date(2026, 0, 15));
    expect(computeResetBoundary(new Date(2027, 0, 15), 1, 15)).toEqual(new Date(2027, 0, 15));
  });

  it('clamps a Feb 29 reset to Feb 28 in common years', () => {
    expect(computeResetBoundary(new Date(2027, 5, 1), 2, 29)).toEqual(new Date(2027, 1, 28));
    expect(computeResetBoundary(new Date(2028, 5, 1), 2, 29)).toEqual(new Date(2028, 1, 29));
  });

  it('prunes marks made before the reset and malformed entries', () => {
    const now = new Date(2026, 11, 2);
    const log = pruneLog(
      {
        recent: new Date(2026, 10, 1).toISOString(),
        old: new Date(2025, 11, 1).toISOString(),
        bad: 'not a date',
        num: 5,
      },
      annual,
      now
    );
    expect(Object.keys(log)).toEqual(['recent']);
  });

  it('hashes keys so member IDs are never stored', async () => {
    const key = await hashLogKey('12345', 'member-uuid-1');
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).toBe(await hashLogKey('12345', 'member-uuid-1'));
    expect(key).not.toBe(await hashLogKey('12345', 'member-uuid-2'));
  });

  it('saves marks in yearly mode, merged with other tabs', async () => {
    const { store } = mockExtensionStorage();
    const now = new Date(2026, 11, 2);
    store[Constants.TITHING_LOG_KEY] = { otherTab: new Date(2026, 10, 1).toISOString() };
    const log = await recordTexted({}, 'hash-1', annual, now);
    expect(Object.keys(log).sort()).toEqual(['hash-1', 'otherTab']);
    expect(store[Constants.TITHING_LOG_KEY]).toEqual(log);
    expect(await loadTextedLog(annual, now)).toEqual(log);
  });

  it('removes one mark in yearly mode and keeps the rest', async () => {
    const { store } = mockExtensionStorage();
    const now = new Date(2026, 11, 2);
    const stamp = new Date(2026, 11, 1).toISOString();
    store[Constants.TITHING_LOG_KEY] = { otherTab: stamp, 'hash-1': stamp };
    const log = await removeTexted({ 'hash-1': stamp }, 'hash-1', annual, now);
    expect(log).toEqual({ otherTab: stamp });
    expect(store[Constants.TITHING_LOG_KEY]).toEqual({ otherTab: stamp });
  });

  it('never writes storage in page-reload mode', async () => {
    const { store } = mockExtensionStorage();
    const pageLoad = { ...annual, resetMode: 'pageLoad' as const };
    const log = await recordTexted({}, 'hash-1', pageLoad);
    expect(Object.keys(log)).toEqual(['hash-1']);
    expect(store[Constants.TITHING_LOG_KEY]).toBeUndefined();
    expect(browser.storage.local.set).not.toHaveBeenCalled();
    expect(await loadTextedLog(pageLoad)).toEqual({});
    expect(await removeTexted(log, 'hash-1', pageLoad)).toEqual({});
    expect(browser.storage.local.set).not.toHaveBeenCalled();
  });
});
