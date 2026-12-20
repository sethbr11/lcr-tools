/**
 * What the campaign panel's controls do: select, create, edit, reset, and delete campaigns, and
 * collapse the panel. Saved changes are applied right away (other tabs get them from storage.onChanged).
 */

import { clearCampaignMarks } from './campaignMarksHelper';
import { confirmDeleteCampaign, openCampaignEditor } from './campaignEditorHelper';
import { setActiveCampaign, setPanelCollapsed } from './campaignStorage';
import { applyMarks, scheduleRefresh } from './renderHelper';
import { applyStore, getActiveCampaign } from './sessionHelper';
import { Constants, Types } from './types';
import { replaceTemplate, showConfirmationModal, showToast } from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Builds the handlers for the panel's controls.
 *
 * @param state - Session state.
 * @returns Panel handlers.
 */
export function buildPanelHandlers(state: Types.SessionState): Types.PanelHandlers {
  const onSaved: Types.StoreSavedHandler = (store) => {
    void applyStore(state, store).then(() => scheduleRefresh(state));
  };
  const save = (update: Promise<Types.CampaignStore | null>): void => {
    void update.then((store) => {
      if (store) onSaved(store);
      else showToast(Constants.CAMPAIGN_SAVE_FAILED, { type: 'error' });
    });
  };
  const textingMethod = (): Types.TextingMethod =>
    state.store?.textingMethod ?? Constants.TEXTING_DEFAULT_TEXTING_METHOD;

  return {
    onSelect: (id) => save(setActiveCampaign(id || null)),
    onNew: () => openCampaignEditor({ campaign: null, textingMethod: textingMethod(), onSaved }),
    onEdit: () => {
      const campaign = getActiveCampaign(state);
      if (campaign) openCampaignEditor({ campaign, textingMethod: textingMethod(), onSaved });
    },
    onReset: () => {
      const campaign = getActiveCampaign(state);
      if (campaign) void confirmReset(state, campaign);
    },
    onDelete: () => {
      const campaign = getActiveCampaign(state);
      if (!campaign) return;
      void confirmDeleteCampaign(campaign).then(({ confirmed, store }) => {
        if (confirmed) save(Promise.resolve(store));
      });
    },
    onToggle: () => save(setPanelCollapsed(!state.store?.panelCollapsed)),
  };
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Asks before forgetting who was texted for a campaign, then clears its marks. */
async function confirmReset(state: Types.SessionState, campaign: Types.Campaign): Promise<void> {
  const confirmed = await showConfirmationModal({
    title: Constants.CAMPAIGN_RESET_CONFIRM_TITLE,
    message: replaceTemplate(Constants.CAMPAIGN_RESET_CONFIRM_MESSAGE, { name: campaign.name }),
    confirmText: Constants.CAMPAIGN_RESET_CONFIRM_LABEL,
    confirmColor: 'danger',
  });
  if (!confirmed) return;
  const cleared = await clearCampaignMarks(campaign.id);
  if (!cleared) {
    showToast(Constants.CAMPAIGN_SAVE_FAILED, { type: 'error' });
    return;
  }
  applyMarks(state, campaign.id, Promise.resolve({}));
}
