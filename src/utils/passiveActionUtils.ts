/**
 * Local storage utility functions for reading and persisting passive action states.
 */

import { browser } from 'wxt/browser';
import { Constants } from '@/types';
import { isUrlMatching } from './navigationUtils';
import { Types } from './types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Retrieves the enabled status of a passive action from extension storage.
 *
 * @param storageKey - The storage key associated with the passive action.
 * @param defaultEnabled - Optional fallback boolean when setting is not yet stored.
 * @returns Promise resolving to true if enabled, false otherwise.
 */
export async function getPassiveActionEnabled(
  storageKey: string,
  defaultEnabled = false
): Promise<boolean> {
  if (!browser?.storage?.local) return defaultEnabled;
  try {
    const result = await browser.storage.local.get(storageKey);
    const value = result[storageKey];
    if (typeof value === 'boolean') return value;
    return defaultEnabled;
  } catch (err) {
    console.error(`LCR Tools: Failed to read passive state for ${storageKey}:`, err);
    return defaultEnabled;
  }
}

/**
 * Persists the enabled status of a passive action to extension storage.
 *
 * @param storageKey - The storage key associated with the passive action.
 * @param enabled - The new enabled boolean state to save.
 * @returns Promise resolving once persisted.
 */
export async function setPassiveActionEnabled(storageKey: string, enabled: boolean): Promise<void> {
  if (!browser?.storage?.local) return;
  try {
    await browser.storage.local.set({ [storageKey]: enabled });
  } catch (err) {
    console.error(`LCR Tools: Failed to save passive state for ${storageKey}:`, err);
  }
}

/**
 * Retrieves all stored passive action states matching the passive actions prefix.
 *
 * @returns Promise resolving to a map of storage keys to enabled boolean flags.
 */
export async function getAllPassiveActionStates(): Promise<Types.PassiveActionStateMap> {
  if (!browser?.storage?.local) return {};
  try {
    const all = await browser.storage.local.get(null);
    const result: Types.PassiveActionStateMap = {};
    for (const [key, val] of Object.entries(all)) {
      if (key.startsWith(Constants.PASSIVE_ACTIONS_PREFIX) && typeof val === 'boolean') {
        result[key] = val;
      }
    }
    return result;
  } catch (err) {
    console.error('LCR Tools: Failed to read all passive action states:', err);
    return {};
  }
}

/**
 * Calls back whenever the page URL changes, including client-side navigation in single-page
 * LCR apps that never reload (content scripts cannot hook the page's own History API calls).
 *
 * @param onChange - Callback receiving the new URL.
 * @param intervalMs - Polling interval in milliseconds.
 * @returns Teardown function that stops watching.
 */
export function watchUrlChanges(
  onChange: (href: string) => void,
  intervalMs: number = Constants.PASSIVE_URL_POLL_MS
): Types.CleanupFn {
  let lastHref = window.location.href;
  const check = (): void => {
    const href = window.location.href;
    if (href === lastHref) return;
    lastHref = href;
    onChange(href);
  };

  const timer = window.setInterval(check, intervalMs);
  window.addEventListener('popstate', check);

  return (): void => {
    window.clearInterval(timer);
    window.removeEventListener('popstate', check);
  };
}

/**
 * Runs each passive action while its toggle is on and the page URL matches its patterns.
 * Re-checks when a toggle changes (so turning one on or off applies immediately) and when the
 * URL changes through client-side navigation.
 *
 * @param runners - Runner function for each passive action ID.
 * @param definitions - Action catalog entries (only passive entries with a runner are used).
 * @returns Teardown function that stops every running action and all watchers.
 */
export function startPassiveActionRunners(
  runners: Types.PassiveRunnerMap,
  definitions: Types.ActionDefinition[]
): Types.CleanupFn {
  const passive = definitions.filter(
    (action): action is Types.PassiveActionDefinition =>
      action.executionMode === 'passive' && !!action.storageKey && !!runners[action.id]
  );
  const storageKeys = new Set(passive.map((action) => action.storageKey));
  const running = new Map<string, Types.CleanupFn>();
  let stopped = false;
  let queue: Promise<void> = Promise.resolve();

  const reconcileOnce = async (): Promise<void> => {
    for (const action of passive) {
      const enabled = await getPassiveActionEnabled(
        action.storageKey,
        action.defaultEnabled ?? false
      );
      const shouldRun =
        !stopped && enabled && isUrlMatching(window.location.href, action.urlPatterns);
      const cleanup = running.get(action.id);
      if (shouldRun && !cleanup) running.set(action.id, runners[action.id]());
      if (!shouldRun && cleanup) {
        cleanup();
        running.delete(action.id);
      }
    }
  };
  // Serialized so overlapping toggles and URL changes never start an action twice
  const reconcile = (): void => {
    queue = queue.then(reconcileOnce).catch((err) => {
      console.error('LCR Tools: Failed to update passive actions:', err);
    });
  };

  const onStorage = (changes: Record<string, unknown>, areaName: string): void => {
    if (areaName === 'local' && Object.keys(changes).some((key) => storageKeys.has(key))) {
      reconcile();
    }
  };
  const storageEvents = browser?.storage?.onChanged;
  storageEvents?.addListener(onStorage);
  const stopWatchingUrl = watchUrlChanges(reconcile);
  reconcile();

  return (): void => {
    stopped = true;
    storageEvents?.removeListener(onStorage);
    stopWatchingUrl();
    running.forEach((cleanup) => cleanup());
    running.clear();
  };
}
