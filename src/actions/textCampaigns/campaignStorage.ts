/**
 * Reads, validates, and saves campaigns in browser.storage.local. Campaigns hold only what the
 * user writes (name, message, greeting, link) plus a random ID and hashing salt.
 */

import { keepCampaignMarks } from './campaignMarksHelper';
import { Constants, Regex, Types } from './types';
import {
  isPlainRecord,
  logDiagnostic,
  normalizeGreetingStyle,
  normalizeTextingMethod,
  randomHex,
  readLocalValue,
  readLocalValueOrThrow,
  readText,
  withStorageLock,
  writeLocalValue,
} from './utils';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Returns the store used before anything is saved.
 *
 * @returns Empty store with default settings.
 */
export function getDefaultCampaignStore(): Types.CampaignStore {
  return {
    campaigns: [],
    activeId: null,
    textingMethod: Constants.TEXTING_DEFAULT_TEXTING_METHOD,
    panelCollapsed: false,
  };
}

/**
 * Validates an unknown stored value, dropping malformed campaigns.
 *
 * @param value - Raw value read from storage.
 * @returns Complete, valid store.
 */
export function normalizeCampaignStore(value: unknown): Types.CampaignStore {
  const defaults = getDefaultCampaignStore();
  if (!isPlainRecord(value)) return defaults;

  const campaigns: Types.Campaign[] = [];
  for (const raw of Array.isArray(value.campaigns) ? value.campaigns : []) {
    const campaign = normalizeCampaign(raw);
    if (campaign && !campaigns.some((saved) => saved.id === campaign.id)) campaigns.push(campaign);
  }
  const selectedId = readText(value.activeId);
  const activeId = campaigns.some((campaign) => campaign.id === selectedId) ? selectedId : null;

  return {
    campaigns,
    activeId,
    textingMethod: normalizeTextingMethod(value.textingMethod),
    panelCollapsed: value.panelCollapsed === true,
  };
}

/**
 * Cleans up editor values and reports the first problem.
 *
 * @param draft - Values typed in the editor.
 * @returns Cleaned draft and an error message (empty when valid).
 */
export function validateCampaignDraft(draft: Types.CampaignDraft): Types.DraftValidation {
  const cleaned: Types.CampaignDraft = {
    name: draft.name.trim().slice(0, Constants.CAMPAIGN_NAME_MAX_LENGTH),
    message: draft.message.trim(),
    greetingStyle: normalizeGreetingStyle(draft.greetingStyle),
    link: draft.link.trim(),
  };
  if (!cleaned.name) return { draft: cleaned, error: Constants.CAMPAIGN_NAME_REQUIRED };
  if (!cleaned.message) return { draft: cleaned, error: Constants.CAMPAIGN_MESSAGE_REQUIRED };
  if (cleaned.link && !Regex.HTTP_URL.test(cleaned.link)) {
    return { draft: cleaned, error: Constants.CAMPAIGN_LINK_INVALID };
  }
  return { draft: cleaned, error: '' };
}

/**
 * Loads the saved store, or defaults when nothing is saved or storage is unavailable.
 *
 * @returns Promise resolving to a valid store.
 */
export async function loadCampaignStore(): Promise<Types.CampaignStore> {
  return normalizeCampaignStore(await readLocalValue(Constants.CAMPAIGN_STORE_KEY));
}

/**
 * Saves a new campaign and selects it.
 *
 * @param draft - Validated editor values.
 * @param textingMethod - Texting method for every campaign.
 * @param now - Creation time.
 * @returns The saved store, or null when saving failed.
 */
export async function createCampaign(
  draft: Types.CampaignDraft,
  textingMethod: Types.TextingMethod,
  now: Date = new Date()
): Promise<Types.CampaignStore | null> {
  const campaign: Types.Campaign = {
    ...draft,
    id: randomHex(Constants.CAMPAIGN_ID_BYTES),
    salt: randomHex(Constants.CAMPAIGN_SALT_BYTES),
    createdAt: now.toISOString(),
  };
  return updateStore((store) => ({
    ...store,
    campaigns: [...store.campaigns, campaign],
    activeId: campaign.id,
    textingMethod,
  }));
}

/**
 * Saves new message settings for a campaign. Its ID, salt, and marks are kept.
 *
 * @param id - Campaign ID.
 * @param draft - Validated editor values.
 * @param textingMethod - Texting method for every campaign.
 * @returns The saved store, or null when saving failed.
 */
export async function updateCampaign(
  id: string,
  draft: Types.CampaignDraft,
  textingMethod: Types.TextingMethod
): Promise<Types.CampaignStore | null> {
  return updateStore((store) => ({
    ...store,
    campaigns: store.campaigns.map((campaign) =>
      campaign.id === id ? { ...campaign, ...draft } : campaign
    ),
    textingMethod,
  }));
}

/**
 * Deletes a campaign and forgets who was texted for it, along with marks of any campaign
 * an earlier delete left behind.
 *
 * @param id - Campaign ID.
 * @returns The saved store, or null when saving failed.
 */
export async function deleteCampaign(id: string): Promise<Types.CampaignStore | null> {
  const store = await updateStore((current) => ({
    ...current,
    campaigns: current.campaigns.filter((campaign) => campaign.id !== id),
    activeId: current.activeId === id ? null : current.activeId,
  }));
  if (store) await keepCampaignMarks(store.campaigns.map((campaign) => campaign.id));
  return store;
}

/**
 * Selects a campaign on every page.
 *
 * @param id - Campaign ID, or null to select none.
 * @returns The saved store, or null when saving failed.
 */
export async function setActiveCampaign(id: string | null): Promise<Types.CampaignStore | null> {
  return updateStore((store) => ({ ...store, activeId: id }));
}

/**
 * Saves whether the panel shows only its title bar.
 *
 * @param collapsed - True to collapse the panel.
 * @returns The saved store, or null when saving failed.
 */
export async function setPanelCollapsed(collapsed: boolean): Promise<Types.CampaignStore | null> {
  return updateStore((store) => ({ ...store, panelCollapsed: collapsed }));
}

/* ==========================================================================
   HELPER FUNCTIONS
   ========================================================================== */

/** Applies a change to the stored campaigns, validates the result, and saves it. */
async function updateStore(
  change: (store: Types.CampaignStore) => Types.CampaignStore
): Promise<Types.CampaignStore | null> {
  return withStorageLock(Constants.CAMPAIGN_STORAGE_LOCK, async () => {
    try {
      const current = normalizeCampaignStore(
        await readLocalValueOrThrow(Constants.CAMPAIGN_STORE_KEY)
      );
      const store = normalizeCampaignStore(change(current));
      if (await writeLocalValue(Constants.CAMPAIGN_STORE_KEY, store)) return store;
    } catch {
      // A failed read must not save over the stored campaigns and their salts.
    }
    logDiagnostic(Constants.CAMPAIGN_LOG_PREFIX, Constants.CAMPAIGN_SAVE_FAILED_LOG);
    return null;
  });
}

/** Validates one stored campaign, or returns null when it is malformed. */
function normalizeCampaign(value: unknown): Types.Campaign | null {
  if (!isPlainRecord(value)) return null;
  const id = readText(value.id);
  const salt = readText(value.salt);
  if (!Regex.CAMPAIGN_HEX_VALUE.test(id) || !Regex.CAMPAIGN_HEX_VALUE.test(salt)) return null;

  const { draft, error } = validateCampaignDraft({
    name: readText(value.name),
    message: typeof value.message === 'string' ? value.message : '',
    greetingStyle: normalizeGreetingStyle(value.greetingStyle),
    link: readText(value.link),
  });
  if (error === Constants.CAMPAIGN_NAME_REQUIRED || error === Constants.CAMPAIGN_MESSAGE_REQUIRED) {
    return null;
  }
  const link = error ? '' : draft.link;
  return { ...draft, link, id, salt, createdAt: readText(value.createdAt) };
}
