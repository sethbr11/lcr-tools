import { defineContentScript } from 'wxt/utils/define-content-script';
import { ACTION_REGISTRY } from '@/actions/registry';
import { runAutoSyncStateDropdown } from '@/actions/autoSyncStateDropdown';
import { runTextCampaigns } from '@/actions/textCampaigns';
import { runTithingDeclarationText } from '@/actions/tithingDeclarationText';
import { startPassiveActionRunners } from '@/utils/passiveActionUtils';

export default defineContentScript({
  matches: ['https://lcr.churchofjesuschrist.org/*', 'https://lcrffe.churchofjesuschrist.org/*'],
  runAt: 'document_idle',
  main() {
    startPassiveActionRunners(
      {
        autoSyncStateDropdown: runAutoSyncStateDropdown,
        tithingDeclarationText: runTithingDeclarationText,
        textCampaigns: runTextCampaigns,
      },
      ACTION_REGISTRY
    );
  },
});
