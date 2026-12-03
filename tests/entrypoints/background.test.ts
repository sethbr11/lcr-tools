import { afterEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { Constants } from '@/types';
import {
  fetchDirectoryContacts,
  handleDirectoryContactsMessage,
  reduceDirectoryHouseholds,
  requestDirectoryContacts,
} from '@/utils/church/directoryContactsUtils';
import { jsonResponse } from '../helpers/responseFixtures';

const LCR_SENDER = {
  id: 'test-extension-id',
  url: 'https://lcrffe.churchofjesuschrist.org/tithing-declaration',
};

const HOUSEHOLDS = [
  {
    uuid: 'household-uuid-1',
    name: 'Smith',
    address: { formatted: ['123 Main St'] },
    coordinates: { lat: 1, lng: 2 },
    members: [
      {
        uuid: 'member-uuid-1',
        householdUuid: 'household-uuid-1',
        head: true,
        name: 'Smith, John Michael',
        givenName: 'John Michael',
        surname: 'Smith',
        phone: { number: '555-0101', e164: '+15555550101', supports: ['sms'] },
        email: { email: 'user@example.com' },
        privacy: { photo: 'STAKE' },
        photoUrl: 'https://example.com/mock-photo.jpg',
      },
      {
        uuid: 'member-uuid-2',
        head: false,
        name: 'Smith, Junior',
        givenName: 'Junior',
        surname: 'Smith',
        phone: { number: '(555) 010-2' },
      },
      { name: 'No UUID' },
    ],
  },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Directory contacts background proxy', () => {
  it('ignores unrelated messages', () => {
    const respond = vi.fn();
    expect(handleDirectoryContactsMessage({ type: 'other' }, LCR_SENDER, respond)).toBe(false);
    expect(respond).not.toHaveBeenCalled();
  });

  it('rejects other extensions, non-LCR pages, and malformed unit numbers', () => {
    const message = { type: Constants.DIRECTORY_CONTACTS_MESSAGE_TYPE, unitNumber: '12345' };
    const cases: Array<[unknown, typeof LCR_SENDER]> = [
      [message, { ...LCR_SENDER, id: 'another-extension' }],
      [message, { ...LCR_SENDER, url: 'https://example.com/' }],
      [message, { ...LCR_SENDER, url: 'https://lcrffe.churchofjesuschrist.org.example.com/' }],
      [{ ...message, unitNumber: '12345&x=1' }, LCR_SENDER],
    ];
    for (const [msg, sender] of cases) {
      const respond = vi.fn();
      expect(handleDirectoryContactsMessage(msg, sender, respond)).toBe(false);
      expect(respond).toHaveBeenCalledWith({ ok: false, reason: 'rejected' });
    }
  });

  it('answers trusted requests asynchronously', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(HOUSEHOLDS));
    const respond = vi.fn();
    const message = { type: Constants.DIRECTORY_CONTACTS_MESSAGE_TYPE, unitNumber: '12345' };
    expect(handleDirectoryContactsMessage(message, LCR_SENDER, respond)).toBe(true);
    await vi.waitFor(() => expect(respond).toHaveBeenCalled());
    expect(fetchSpy.mock.calls[0][0]).toBe(
      'https://directory.churchofjesuschrist.org/api/v4/households?unit=12345'
    );
    expect(respond.mock.calls[0][0].ok).toBe(true);
  });

  it('keeps only names, household, and phone fields', () => {
    const contacts = reduceDirectoryHouseholds(HOUSEHOLDS);
    expect(contacts).toEqual([
      {
        uuid: 'member-uuid-1',
        householdUuid: 'household-uuid-1',
        head: true,
        name: 'Smith, John Michael',
        givenName: 'John Michael',
        surname: 'Smith',
        phoneDial: '+15555550101',
        phoneDisplay: '555-0101',
      },
      {
        uuid: 'member-uuid-2',
        householdUuid: 'household-uuid-1',
        head: false,
        name: 'Smith, Junior',
        givenName: 'Junior',
        surname: 'Smith',
        phoneDial: '5550102',
        phoneDisplay: '(555) 010-2',
      },
    ]);
    expect(JSON.stringify(contacts)).not.toMatch(/Main St|example\.com|lat|privacy|photo/);
  });

  it('maps signed-out, network, and invalid responses', async () => {
    const run = (impl: () => Promise<Response>) =>
      fetchDirectoryContacts('12345', vi.fn(impl) as unknown as typeof fetch);
    expect(await run(async () => jsonResponse({}, 401))).toEqual({
      ok: false,
      reason: 'signedOut',
    });
    expect(
      await run(
        async () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })
      )
    ).toEqual({ ok: false, reason: 'signedOut' });
    expect(await run(async () => jsonResponse({}, 500))).toEqual({ ok: false, reason: 'network' });
    expect(await run(() => Promise.reject(new Error('offline')))).toEqual({
      ok: false,
      reason: 'network',
    });
    expect(await run(async () => jsonResponse({ not: 'an array' }))).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });

  it('validates the reply on the content-script side', async () => {
    vi.spyOn(browser.runtime, 'sendMessage').mockResolvedValueOnce({ unexpected: true } as never);
    expect(await requestDirectoryContacts('12345')).toEqual({ ok: false, reason: 'network' });

    vi.spyOn(browser.runtime, 'sendMessage').mockRejectedValueOnce(new Error('no receiver'));
    expect(await requestDirectoryContacts('12345')).toEqual({ ok: false, reason: 'network' });
  });
});
