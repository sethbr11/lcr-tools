import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTION_REGISTRY } from '@/actions/registry';
import { Constants } from '@/types';
import { startPassiveActionRunners } from '@/utils/passiveActionUtils';
import { mockExtensionStorage } from '../helpers/textingFixtures';
import { waitForAssertion } from '../helpers/waitFor';

const TITHING_URL =
  'https://lcrffe.churchofjesuschrist.org/tithing-declaration?tab=tithing-declaration&declarationYear=2026';

describe('passive action runners', () => {
  let storage: ReturnType<typeof mockExtensionStorage>;
  let href = TITHING_URL;
  const cleanup = vi.fn();
  const runTithing = vi.fn(() => cleanup);
  const runAutoSync = vi.fn(() => vi.fn());
  let stop: () => void = () => {};

  beforeEach(() => {
    vi.restoreAllMocks();
    cleanup.mockClear();
    runTithing.mockClear();
    runAutoSync.mockClear();
    storage = mockExtensionStorage();
    href = TITHING_URL;
    vi.spyOn(window, 'location', 'get').mockImplementation(() => ({ href }) as Location);
  });

  afterEach(() => {
    stop();
  });

  /** Starts the runners with the real registry. */
  function start(): void {
    stop = startPassiveActionRunners(
      { autoSyncStateDropdown: runAutoSync, tithingDeclarationText: runTithing },
      ACTION_REGISTRY
    );
  }

  it('starts an enabled action on a matching page only', async () => {
    storage.store[Constants.PASSIVE_TITHING_TEXT_KEY] = true;
    storage.store[Constants.PASSIVE_STATE_DROPDOWN_KEY] = true;
    start();
    await waitForAssertion(() => expect(runTithing).toHaveBeenCalledTimes(1));
    expect(runAutoSync).not.toHaveBeenCalled();
  });

  it('applies the toggle immediately in both directions', async () => {
    start();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(runTithing).not.toHaveBeenCalled();

    storage.emitChange(Constants.PASSIVE_TITHING_TEXT_KEY, true);
    await waitForAssertion(() => expect(runTithing).toHaveBeenCalledTimes(1));

    storage.emitChange(Constants.PASSIVE_TITHING_TEXT_KEY, false);
    await waitForAssertion(() => expect(cleanup).toHaveBeenCalledTimes(1));

    storage.emitChange(Constants.PASSIVE_TITHING_TEXT_KEY, true);
    await waitForAssertion(() => expect(runTithing).toHaveBeenCalledTimes(2));
  });

  it('follows client-side navigation away from and back to the page', async () => {
    vi.useFakeTimers();
    try {
      storage.store[Constants.PASSIVE_TITHING_TEXT_KEY] = true;
      start();
      await vi.advanceTimersByTimeAsync(10);
      expect(runTithing).toHaveBeenCalledTimes(1);

      href = 'https://lcrffe.churchofjesuschrist.org/participants/participant-info?id=1000001';
      await vi.advanceTimersByTimeAsync(Constants.PASSIVE_URL_POLL_MS + 10);
      expect(cleanup).toHaveBeenCalledTimes(1);

      href = TITHING_URL;
      await vi.advanceTimersByTimeAsync(Constants.PASSIVE_URL_POLL_MS + 10);
      expect(runTithing).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops running actions on teardown', async () => {
    storage.store[Constants.PASSIVE_TITHING_TEXT_KEY] = true;
    start();
    await waitForAssertion(() => expect(runTithing).toHaveBeenCalledTimes(1));
    stop();
    expect(cleanup).toHaveBeenCalledTimes(1);
    stop = () => {};
  });

  it('stops a tool leaving the page before starting the next one', async () => {
    vi.useFakeTimers();
    try {
      const order: string[] = [];
      const runCampaigns = vi.fn(() => () => order.push('stop campaigns'));
      runTithing.mockImplementation(() => {
        order.push('start tithing');
        return cleanup;
      });
      storage.store[Constants.PASSIVE_TEXT_CAMPAIGNS_KEY] = true;
      storage.store[Constants.PASSIVE_TITHING_TEXT_KEY] = true;
      href = 'https://lcr.churchofjesuschrist.org/mlt/records/member-list';
      stop = startPassiveActionRunners(
        { tithingDeclarationText: runTithing, textCampaigns: runCampaigns },
        ACTION_REGISTRY
      );
      await vi.advanceTimersByTimeAsync(10);

      href = TITHING_URL;
      await vi.advanceTimersByTimeAsync(Constants.PASSIVE_URL_POLL_MS + 10);
      expect(order).toEqual(['stop campaigns', 'start tithing']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps Text Campaigns running while navigating between member lists', async () => {
    vi.useFakeTimers();
    try {
      const runCampaigns = vi.fn(() => cleanup);
      storage.store[Constants.PASSIVE_TEXT_CAMPAIGNS_KEY] = true;
      href = 'https://lcr.churchofjesuschrist.org/mlt/records/member-list';
      stop = startPassiveActionRunners({ textCampaigns: runCampaigns }, ACTION_REGISTRY);
      await vi.advanceTimersByTimeAsync(10);
      expect(runCampaigns).toHaveBeenCalledTimes(1);

      href = 'https://lcr.churchofjesuschrist.org/mlt/report/custom-reports-details/report-1';
      await vi.advanceTimersByTimeAsync(Constants.PASSIVE_URL_POLL_MS + 10);
      expect(runCampaigns).toHaveBeenCalledTimes(1);
      expect(cleanup).not.toHaveBeenCalled();

      href = 'https://lcr.churchofjesuschrist.org/mlt/report/members-moved-in';
      await vi.advanceTimersByTimeAsync(Constants.PASSIVE_URL_POLL_MS + 10);
      expect(cleanup).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
