/**
 * Text Campaigns: a campaign panel and Text column on the LCR Member Directory and custom
 * reports. Leaders write a message once per campaign, then text members down the list and see
 * who has been texted for the selected campaign. Phone numbers come from the page itself.
 */

import { mountCampaignPanel } from './campaignPanelHelper';
import { bindSessionListeners } from './listenersHelper';
import { buildPanelHandlers } from './panelActionsHelper';
import { refreshSession, scheduleRefresh } from './renderHelper';
import { createSessionState, teardownSession } from './sessionHelper';
import { Types } from './types';
import { observePageMutations } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Starts the campaign panel and Text column on the current page and keeps them in sync until
 * stopped. Pipeline: show the panel, load saved campaigns, verify the member table's name and
 * phone columns, then render the Text column for the selected campaign.
 *
 * @returns Function that removes the panel, the column, and every listener.
 */
export function runTextCampaigns(): Types.CleanupFn {
  // Step 1: Fresh state for this page
  const state = createSessionState();

  // Step 2: Campaign panel (picker, New, Edit, Reset marks, and the page's texted count)
  mountCampaignPanel(buildPanelHandlers(state));

  // Step 3: Re-render after React re-renders and campaign or texted-mark changes in any tab
  const refresh = (): void => scheduleRefresh(state);
  const stopObserving = observePageMutations(refresh);
  const unbindListeners = bindSessionListeners(state, refresh);

  // Step 4: Load campaigns, verify the member table, and render
  refreshSession(state);

  // Step 5: Teardown when the action is turned off or the page changes
  return () => {
    stopObserving();
    unbindListeners();
    teardownSession(state);
  };
}
