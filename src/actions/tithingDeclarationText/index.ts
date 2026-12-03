/**
 * Tithing Declaration Texts: adds a Text column to the LCR Finance tithing declaration page.
 * Households that have not declared get a button that copies a message from the popup
 * template and opens a text to the phone number shared in the Church Directory.
 */

import { observePageMutations } from './columnInjectionHelper';
import { createSessionState } from './sessionDataHelper';
import { bindSessionListeners, teardownSession } from './sessionListenersHelper';
import { refreshSession, scheduleRefresh } from './sessionRenderHelper';
import { Types } from './types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Starts the Text column on the current page and keeps it in sync until stopped.
 * Pipeline: verify the table's header layout, resolve the unit, load LCR declaration data and
 * Church Directory contacts in parallel, then inject and keep re-rendering the column.
 *
 * @returns Function that removes the column and every listener.
 */
export function runTithingDeclarationText(): Types.CleanupFn {
  // Step 1: Fresh state for this page
  const state = createSessionState();

  // Step 2: Re-render after React re-renders, radio changes, and settings or texted-mark changes
  const refresh = (): void => scheduleRefresh(state);
  const stopObserving = observePageMutations(refresh);
  const unbindListeners = bindSessionListeners(state, refresh);

  // Step 3: Verify the table, start loading data, and inject the column
  refreshSession(state);

  // Step 4: Teardown when the action is turned off or the page changes
  return () => {
    stopObserving();
    unbindListeners();
    teardownSession(state);
  };
}
