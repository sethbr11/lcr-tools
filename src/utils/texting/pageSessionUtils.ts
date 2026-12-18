/**
 * Lifecycle helpers shared by Text column sessions: debounced refreshes, the grace period for
 * tables LCR is still loading, and warnings shown once per page.
 */

import { showLcrMaintenanceModal } from '../ui/maintenanceUtils';
import { showToast } from '../ui/uiUtils';
import { Constants, Types } from '../types';

/* ==========================================================================
   EXPORTED FUNCTIONS
   ========================================================================== */

/**
 * Creates the timers and flags for a new session.
 *
 * @returns Fresh session core state.
 */
export function createColumnSessionCore(): Types.ColumnSessionCore {
  return {
    active: true,
    refreshTimer: null,
    layoutSuspectSince: null,
    layoutTimer: null,
    warnings: new Set(),
  };
}

/**
 * Runs a refresh after changes settle.
 *
 * @param core - Session core state.
 * @param refresh - Refresh to run.
 */
export function scheduleColumnRefresh(
  core: Types.ColumnSessionCore,
  refresh: Types.RefreshCallback
): void {
  if (!core.active) return;
  if (core.refreshTimer !== null) window.clearTimeout(core.refreshTimer);
  core.refreshTimer = window.setTimeout(() => {
    core.refreshTimer = null;
    refresh();
  }, Constants.TEXTING_RENDER_DEBOUNCE_MS);
}

/**
 * Starts (or continues) the grace period for a table that looks changed while LCR may still be
 * loading it. Once the grace period is over, onExpired runs; until then the table is re-checked.
 *
 * @param core - Session core state.
 * @param recheck - Refresh that looks at the table again.
 * @param onExpired - Called when the table still looks changed after the grace period.
 */
export function suspectLayoutChange(
  core: Types.ColumnSessionCore,
  recheck: Types.RefreshCallback,
  onExpired: Types.RefreshCallback
): void {
  const now = Date.now();
  core.layoutSuspectSince ??= now;
  const elapsed = now - core.layoutSuspectSince;
  if (elapsed >= Constants.TEXTING_LAYOUT_GRACE_MS) {
    clearLayoutSuspicion(core);
    onExpired();
    return;
  }
  if (core.layoutTimer !== null) return;
  core.layoutTimer = window.setTimeout(
    () => {
      core.layoutTimer = null;
      recheck();
    },
    Constants.TEXTING_LAYOUT_GRACE_MS - elapsed + Constants.TEXTING_RENDER_DEBOUNCE_MS
  );
}

/**
 * Ends the grace period because the table looks normal again (or is gone).
 *
 * @param core - Session core state.
 */
export function clearLayoutSuspicion(core: Types.ColumnSessionCore): void {
  core.layoutSuspectSince = null;
  if (core.layoutTimer !== null) window.clearTimeout(core.layoutTimer);
  core.layoutTimer = null;
}

/**
 * Shows a warning toast once per page load.
 *
 * @param core - Session core state.
 * @param message - Toast text.
 * @param onClick - Optional click handler.
 */
export function warnOnce(
  core: Types.ColumnSessionCore,
  message: string,
  onClick?: () => void
): void {
  if (core.warnings.has(message)) return;
  core.warnings.add(message);
  showToast(message, { type: 'warning', duration: Constants.TEXTING_TOAST_DURATION_MS, onClick });
}

/**
 * Shows the LCR maintenance modal once per page load (AGENTS.md §10.3).
 *
 * @param core - Session core state.
 * @param actionName - Action shown in the modal.
 * @param reason - What no longer matched.
 */
export function reportLayoutChangeOnce(
  core: Types.ColumnSessionCore,
  actionName: string,
  reason: string
): void {
  if (core.warnings.has(reason)) return;
  core.warnings.add(reason);
  showLcrMaintenanceModal(actionName, reason);
}

/**
 * Marks the session stopped and clears its timers.
 *
 * @param core - Session core state.
 */
export function stopColumnSession(core: Types.ColumnSessionCore): void {
  core.active = false;
  if (core.refreshTimer !== null) window.clearTimeout(core.refreshTimer);
  if (core.layoutTimer !== null) window.clearTimeout(core.layoutTimer);
  core.refreshTimer = null;
  core.layoutTimer = null;
}
