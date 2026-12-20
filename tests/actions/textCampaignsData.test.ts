import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearCampaignMarks,
  hashMarkKeys,
  keepCampaignMarks,
  loadCampaignMarks,
  lookupMark,
  recordCampaignMark,
  removeCampaignMark,
  toPersonKey,
  toPhoneKey,
} from '@/actions/textCampaigns/campaignMarksHelper';
import { buildCampaignMessage } from '@/actions/textCampaigns/campaignMessageHelper';
import {
  createCampaign,
  deleteCampaign,
  loadCampaignStore,
  normalizeCampaignStore,
  setActiveCampaign,
  updateCampaign,
  validateCampaignDraft,
} from '@/actions/textCampaigns/campaignStorage';
import { Constants } from '@/actions/textCampaigns/types';
import { browser } from 'wxt/browser';
import { makeCampaign } from '../helpers/campaignFixtures';
import { type MockStorage, mockExtensionStorage } from '../helpers/textingFixtures';

/** Hashed keys for a synthetic member. */
const KEYS = { phoneHash: 'phone-hash-1', personHash: 'person-hash-1' };

describe('mark keys', () => {
  it('matches the same number however it is formatted', () => {
    expect(toPhoneKey('+1 (555) 555-0101')).toBe('5555550101');
    expect(toPhoneKey('555.555.0101')).toBe('5555550101');
    expect(toPhoneKey('15555550101')).toBe('5555550101');
    expect(toPhoneKey('+44 20 5555 0101')).toBe('442055550101');
  });

  it('tells people sharing a number apart by surname and first given name', () => {
    expect(toPersonKey('John Michael', 'Smith')).toBe(toPersonKey('john', 'SMITH'));
    expect(toPersonKey('Mary', 'Smith')).not.toBe(toPersonKey('John', 'Smith'));
  });

  it('hashes keys with the campaign salt so no number is stored', async () => {
    const first = await hashMarkKeys('aaaa', '5555550101', 'smith|john');
    const again = await hashMarkKeys('aaaa', '5555550101', 'smith|john');
    const otherSalt = await hashMarkKeys('bbbb', '5555550101', 'smith|john');
    expect(again).toEqual(first);
    expect(otherSalt.phoneHash).not.toBe(first.phoneHash);
    expect(first.phoneHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(first)).not.toContain('5555550101');
  });

  it('reports texts to someone else at the same number', () => {
    const marks = {
      [KEYS.phoneHash]: {
        'person-hash-2': '2026-01-02T10:00:00.000Z',
        'person-hash-3': '2026-01-04T10:00:00.000Z',
      },
    };
    expect(lookupMark(marks, KEYS)).toEqual({
      textedAt: null,
      numberTextedAt: '2026-01-04T10:00:00.000Z',
    });
    expect(lookupMark({}, KEYS)).toEqual({ textedAt: null, numberTextedAt: null });
  });
});

describe('campaign marks storage', () => {
  let storage: MockStorage;

  beforeEach(() => {
    vi.restoreAllMocks();
    storage = mockExtensionStorage();
  });

  it('records and removes marks, keeping other campaigns and dropping empty numbers', async () => {
    storage.store[Constants.CAMPAIGN_MARKS_KEY] = { other: { h: { p: '2026-01-01T00:00:00Z' } } };
    const now = new Date(2026, 1, 1, 21, 45);
    const marks = await recordCampaignMark('aaaa1111', KEYS, now);
    expect(marks).toEqual({ [KEYS.phoneHash]: { [KEYS.personHash]: '2026-02-01' } });
    expect(await loadCampaignMarks('aaaa1111')).toEqual(marks);

    expect(await removeCampaignMark('aaaa1111', KEYS)).toEqual({});
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toEqual({
      other: { h: { p: '2026-01-01T00:00:00Z' } },
      aaaa1111: {},
    });
  });

  it('keeps every mark when texts are recorded at the same time', async () => {
    const second = { phoneHash: 'phone-hash-2', personHash: 'person-hash-2' };
    await Promise.all([
      recordCampaignMark('aaaa1111', KEYS),
      recordCampaignMark('aaaa1111', second),
      recordCampaignMark('cccc3333', KEYS),
    ]);
    const marks = await loadCampaignMarks('aaaa1111');
    expect(Object.keys(marks).sort()).toEqual([KEYS.phoneHash, second.phoneHash]);
    expect(Object.keys(await loadCampaignMarks('cccc3333'))).toEqual([KEYS.phoneHash]);
  });

  it('never overwrites saved marks after a failed read, and reports a failed save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const saved = { aaaa1111: { h: { p: '2026-01-01T00:00:00Z' } } };
    storage.store[Constants.CAMPAIGN_MARKS_KEY] = saved;
    vi.spyOn(browser.storage.local, 'get').mockRejectedValueOnce(new Error('read failed'));
    expect(await recordCampaignMark('aaaa1111', KEYS)).toBeNull();
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toEqual(saved);

    vi.spyOn(browser.storage.local, 'set').mockRejectedValueOnce(new Error('quota'));
    expect(await recordCampaignMark('aaaa1111', KEYS)).toBeNull();
    expect(await clearCampaignMarks('aaaa1111')).toBe(true);
  });

  it('forgets marks of campaigns that no longer exist', async () => {
    storage.store[Constants.CAMPAIGN_MARKS_KEY] = {
      aaaa1111: { h: { p: '2026-01-01T00:00:00Z' } },
      orphan: { h: { p: '2026-01-01T00:00:00Z' } },
    };
    expect(await keepCampaignMarks(['aaaa1111'])).toBe(true);
    expect(Object.keys(storage.store[Constants.CAMPAIGN_MARKS_KEY] as object)).toEqual([
      'aaaa1111',
    ]);
  });

  it('clears one campaign and drops malformed stored marks', async () => {
    storage.store[Constants.CAMPAIGN_MARKS_KEY] = {
      aaaa1111: { h: { p: '2026-01-01T00:00:00Z' } },
      other: { h: { p: 42, q: '2026-01-01T00:00:00Z' }, bad: 'x' },
    };
    expect(await clearCampaignMarks('aaaa1111')).toBe(true);
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toEqual({
      other: { h: { q: '2026-01-01T00:00:00Z' } },
    });
  });
});

describe('campaign storage', () => {
  let storage: MockStorage;

  beforeEach(() => {
    vi.restoreAllMocks();
    storage = mockExtensionStorage();
  });

  it('drops malformed campaigns, duplicate IDs, and an unknown selection', () => {
    const store = normalizeCampaignStore({
      campaigns: [
        makeCampaign({ link: 'not a link' }),
        makeCampaign({ name: 'Duplicate' }),
        makeCampaign({ id: 'NOT-HEX' }),
        makeCampaign({ id: 'cccc3333', message: '   ' }),
        'junk',
      ],
      activeId: 'missing',
      textingMethod: 'carrier pigeon',
      panelCollapsed: 'yes',
    });
    expect(store.campaigns).toEqual([makeCampaign()]);
    expect(store.activeId).toBeNull();
    expect(store.textingMethod).toBe(Constants.TEXTING_DEFAULT_TEXTING_METHOD);
    expect(store.panelCollapsed).toBe(false);
  });

  it('keeps saved campaigns when storage cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const saved = { campaigns: [makeCampaign()], activeId: 'aaaa1111' };
    storage.store[Constants.CAMPAIGN_STORE_KEY] = saved;
    vi.spyOn(browser.storage.local, 'get').mockRejectedValueOnce(new Error('read failed'));
    expect(await setActiveCampaign(null)).toBeNull();
    expect(storage.store[Constants.CAMPAIGN_STORE_KEY]).toBe(saved);
  });

  it('keeps both campaigns when two are created at the same time', async () => {
    const draft = { name: 'Social', message: 'Hi', greetingStyle: 'formal' as const, link: '' };
    await Promise.all([createCampaign(draft, 'copy'), createCampaign(draft, 'copy')]);
    expect((await loadCampaignStore()).campaigns).toHaveLength(2);
  });

  it('validates editor values', () => {
    const draft = {
      name: ' Ward social ',
      message: 'Hi',
      greetingStyle: 'formal' as const,
      link: '',
    };
    expect(validateCampaignDraft(draft)).toEqual({
      draft: { ...draft, name: 'Ward social' },
      error: '',
      field: null,
    });
    expect(validateCampaignDraft({ ...draft, name: ' ' })).toMatchObject({
      error: Constants.CAMPAIGN_NAME_REQUIRED,
      field: 'name',
    });
    expect(validateCampaignDraft({ ...draft, message: '' })).toMatchObject({
      error: Constants.CAMPAIGN_MESSAGE_REQUIRED,
      field: 'message',
    });
    expect(validateCampaignDraft({ ...draft, link: 'example.com' })).toMatchObject({
      error: Constants.CAMPAIGN_LINK_INVALID,
      field: 'link',
    });
  });

  it('creates, selects, updates, and deletes campaigns', async () => {
    const draft = {
      name: 'Ward social',
      message: 'Hi {greeting}',
      greetingStyle: 'formal' as const,
      link: '',
    };
    const created = await createCampaign(draft, 'copy');
    const campaign = created?.campaigns[0];
    expect(campaign?.id).toMatch(/^[0-9a-f]{16}$/);
    expect(campaign?.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(created).toMatchObject({ activeId: campaign?.id, textingMethod: 'copy' });

    const id = campaign?.id ?? '';
    const updated = await updateCampaign(id, { ...draft, message: 'Hello {firstName}' }, 'sms');
    expect(updated?.campaigns[0]).toMatchObject({
      id,
      salt: campaign?.salt,
      message: 'Hello {firstName}',
    });
    expect((await setActiveCampaign(null))?.activeId).toBeNull();

    storage.store[Constants.CAMPAIGN_MARKS_KEY] = { [id]: { h: { p: '2026-01-01T00:00:00Z' } } };
    expect((await deleteCampaign(id))?.campaigns).toEqual([]);
    expect(storage.store[Constants.CAMPAIGN_MARKS_KEY]).toEqual({});
    expect((await loadCampaignStore()).campaigns).toEqual([]);
  });
});

describe('buildCampaignMessage', () => {
  it('greets by title when gender is known and leaves out an empty link line', () => {
    const person = { firstName: 'Jane', lastName: 'Doe', gender: 'Female' };
    expect(buildCampaignMessage(makeCampaign(), person)).toBe('Hi Sister Doe! Join us Friday.');
    expect(buildCampaignMessage(makeCampaign({ link: 'https://example.com/rsvp' }), person)).toBe(
      'Hi Sister Doe! Join us Friday.\nhttps://example.com/rsvp'
    );
  });

  it('falls back to the first name without a gender column', () => {
    const person = { firstName: 'Jane', lastName: 'Doe', gender: null };
    const campaign = makeCampaign({ message: '{greeting}, {firstName} {lastName}' });
    expect(buildCampaignMessage(campaign, person)).toBe('Jane, Jane Doe');
    expect(buildCampaignMessage({ ...campaign, greetingStyle: 'firstName' }, person)).toBe(
      'Jane, Jane Doe'
    );
  });
});
