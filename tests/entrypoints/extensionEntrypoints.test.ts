import { describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { ACTION_REGISTRY } from '@/actions/registry';
import { runTextCampaigns } from '@/actions/textCampaigns';
import { runTithingDeclarationText } from '@/actions/tithingDeclarationText';
import background from '@/entrypoints/background';
import passiveActions from '@/entrypoints/passive-actions.content';
import { handleDirectoryContactsMessage } from '@/utils/church/directoryContactsUtils';
import { startPassiveActionRunners } from '@/utils/passiveActionUtils';

vi.mock('@/utils/passiveActionUtils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/passiveActionUtils')>()),
  startPassiveActionRunners: vi.fn(),
}));

describe('extension entrypoints', () => {
  it('answers Directory contact requests from a non-persistent background page', () => {
    const addListener = vi.spyOn(browser.runtime.onMessage, 'addListener');
    expect(background.persistent).toBe(false);
    background.main();
    expect(addListener).toHaveBeenCalledWith(handleDirectoryContactsMessage);
  });

  it('runs every passive action on LCR and LCR Finance pages', () => {
    expect(passiveActions.matches).toEqual([
      'https://lcr.churchofjesuschrist.org/*',
      'https://lcrffe.churchofjesuschrist.org/*',
    ]);
    passiveActions.main({} as never);

    const [runners, definitions] = vi.mocked(startPassiveActionRunners).mock.calls[0];
    expect(definitions).toBe(ACTION_REGISTRY);
    expect(runners.tithingDeclarationText).toBe(runTithingDeclarationText);
    expect(runners.textCampaigns).toBe(runTextCampaigns);
    const passiveIds = ACTION_REGISTRY.filter((action) => action.executionMode === 'passive').map(
      (action) => action.id
    );
    expect(Object.keys(runners).sort()).toEqual(passiveIds.sort());
  });
});
