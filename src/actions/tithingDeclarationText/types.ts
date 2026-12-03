/**
 * Action-specific type definitions for Tithing Declaration Texts.
 * Constants, Regex, and Dom live in sibling files and are re-exported here.
 */

import * as Base from '@/types';
import type { Types as UtilTypes } from '@/utils/types';

export { Constants } from './constants';
export { Regex } from './regex';
export { Dom } from './dom';

/* ==========================================================================
   TYPES
   ========================================================================== */

export namespace Types {
  /** Teardown function that removes everything the action added to the page. */
  export type CleanupFn = Base.Types.CleanupFn;
  /** Minimal Church Directory contact returned by the background proxy. */
  export type DirectoryContact = UtilTypes.DirectoryContact;
  /** Response to a Directory contacts request. */
  export type DirectoryContactsResponse = UtilTypes.DirectoryContactsResponse;
  /** Toast display options. */
  export type ToastOptions = Base.Types.ToastOptions;

  /** How the message greets the person being texted. */
  export type GreetingStyle = 'formal' | 'firstName';
  /** User-selected way to send the text. */
  export type TextingMethod = 'auto' | 'sms' | 'copy';
  /** Concrete texting method after resolving 'auto' for this platform. */
  export type ResolvedTextingMethod = 'sms' | 'copy';
  /** When texted marks are forgotten. */
  export type TextedResetMode = 'annual' | 'pageLoad';

  /** User settings for tithing declaration texts, stored in browser.storage.local. */
  export interface TithingTextSettings {
    /** Message template with {greeting}, {firstName}, {lastName}, {year}, {schedulingLink}. */
    template: string;
    /** Optional web address where members can schedule with the bishop. */
    schedulingUrl: string;
    /** Greeting style used for {greeting}. */
    greetingStyle: GreetingStyle;
    /** Texting method preference. */
    textingMethod: TextingMethod;
    /** When texted marks reset. */
    resetMode: TextedResetMode;
    /** Month (1-12) of the yearly reset. */
    resetMonth: number;
    /** Day of month of the yearly reset. */
    resetDay: number;
    /** Optional unit number used when the page does not reveal it. */
    unitNumber: string;
  }

  /** Where the unit (and org) numbers were found. */
  export type UnitSource = 'nextData' | 'pageApi' | 'settings';

  /** Resolved org and unit for the current page. */
  export interface UnitContext {
    /** LCR Finance org ID, required for the declaration query; null when unknown. */
    orgId: number | null;
    /** Church unit number. */
    unitNumber: string;
    /** Where the values came from (logged without the values themselves). */
    source: UnitSource;
  }

  /** Org and unit numbers found together in page data. */
  export interface UnitPair {
    /** LCR Finance org ID. */
    orgId: number;
    /** Church unit number. */
    unitNumber: number;
  }

  /** Browser performance entry fields the unit resolver reads. */
  export interface ResourceEntry {
    /** Absolute URL of the loaded resource. */
    name: string;
  }

  /** Source of resource timing entries (window.performance, or a stub in tests). */
  export interface ResourceEntrySource {
    /** Returns the page's loaded resources. */
    getEntriesByType(type: string): ResourceEntry[];
  }

  /** Inputs the unit resolver reads, injectable for tests. */
  export interface UnitResolverEnvironment {
    /** Document containing the Next.js page data script. */
    doc: Document;
    /** Source of the page's loaded resource URLs. */
    performance: ResourceEntrySource;
    /** Fetch implementation used to re-read page endpoints. */
    fetchImpl: typeof fetch;
  }

  /** One person's declaration record, trimmed to the fields this action uses. */
  export interface DeclarationRecord {
    /** Display name as LCR provides it. */
    name: string;
    /** Sortable name (typically "Last, First Middle"). */
    nameSort: string;
    /** Declaration status code, or null when none is recorded. */
    status: string | null;
    /** Gender code, or null when unknown. */
    gender: string | null;
    /** Finance participant ID, or null for people without one. */
    participantId: string | null;
    /** Member UUID. */
    uuId: string;
    /** Head-of-household member UUID, or null when unknown. */
    hohUuId: string | null;
  }

  /** Lookup tables over declaration records. */
  export interface DeclarationIndex {
    /** Records keyed by participant ID. */
    byParticipantId: Map<string, DeclarationRecord>;
    /** Records keyed by member UUID. */
    byUuid: Map<string, DeclarationRecord>;
    /** Records keyed by normalized name (both name and nameSort). */
    byName: Map<string, DeclarationRecord[]>;
  }

  /** Lookup tables over Directory contacts. */
  export interface ContactIndex {
    /** Contacts keyed by member UUID. */
    byUuid: Map<string, DirectoryContact>;
    /** Contacts grouped by household UUID. */
    byHousehold: Map<string, DirectoryContact[]>;
    /** Contacts keyed by normalized full name. */
    byName: Map<string, DirectoryContact[]>;
    /** Contacts keyed by normalized surname plus first given name. */
    bySurnameGiven: Map<string, DirectoryContact[]>;
  }

  /** Verified structure of the declaration table. */
  export interface TableContract {
    /** The declaration table element. */
    table: HTMLTableElement;
    /** Header row the Text column header is appended to. */
    headerRow: HTMLTableRowElement;
    /** Index of the name column. */
    nameIndex: number;
    /** Indexes of the Full, Part, and Non status columns. */
    statusIndexes: number[];
    /** Minimum number of page-owned cells a data row must have. */
    minCells: number;
  }

  /** Result of scanning the page for the declaration table. */
  export interface TableLookup {
    /** The verified table, or null when none matches. */
    contract: TableContract | null;
    /** True when a declaration table is present but its columns no longer match. */
    layoutChanged: boolean;
  }

  /** A member row and the facts read from it. */
  export interface ScannedRow {
    /** The body row. */
    row: HTMLTableRowElement;
    /** Facts read from the row. */
    info: RowInfo;
  }

  /** Result of reading every body row of the table. */
  export interface RowScan {
    /** Rows shaped like member rows (all columns, no spanning cells). */
    candidates: number;
    /** Member rows that could be read. */
    rows: ScannedRow[];
  }

  /** Facts read from one table row. */
  export interface RowInfo {
    /** Visible member name text. */
    nameText: string;
    /** Participant ID from the row's donation link, or null. */
    participantId: string | null;
    /** True when a Full, Part, or Non radio is checked. */
    declared: boolean;
  }

  /** Data available for deciding each row's cell. */
  export interface MatchData {
    /** True while declarations or contacts are still loading. */
    loading: boolean;
    /** Declaration lookups (Tier A), or null when unavailable. */
    declarations: DeclarationIndex | null;
    /** Directory contact lookups, or null when they failed to load. */
    contacts: ContactIndex | null;
  }

  /** The person a text will be sent to. */
  export interface Recipient {
    /** Directory member UUID of the recipient. */
    uuid: string;
    /** Number placed in the sms: link. */
    phoneDial: string;
    /** Number shown in copy mode. */
    phoneDisplay: string;
    /** First name used in the greeting. */
    firstName: string;
    /** Last name used in the greeting. */
    lastName: string;
    /** Gender code used for Brother/Sister, or null when unknown. */
    gender: string | null;
  }

  /** Row whose household already declared. */
  export interface DoneDecision {
    /** Decision discriminator. */
    kind: 'done';
  }
  /** Row waiting on data. */
  export interface LoadingDecision {
    /** Decision discriminator. */
    kind: 'loading';
  }
  /** Row that can be texted. */
  export interface TextDecision {
    /** Decision discriminator. */
    kind: 'text';
    /** Member UUID identifying the household row in the texted log. */
    rowKey: string;
    /** Person who receives the text. */
    recipient: Recipient;
  }
  /** Row that cannot be texted. */
  export interface UnavailableDecision {
    /** Decision discriminator. */
    kind: 'unavailable';
    /** Tooltip text explaining why. */
    reason: string;
  }
  /** What to show in a row's Text cell. */
  export type RowDecision = DoneDecision | LoadingDecision | TextDecision | UnavailableDecision;

  /** Callback run when a Text button is clicked. */
  export type TextClickHandler = (decision: TextDecision, button: HTMLButtonElement) => void;

  /** Callback run when the × on a texted household's button is clicked. */
  export type UnmarkClickHandler = (decision: TextDecision) => void;

  /** Click handlers for the buttons in a Text cell. */
  export interface RowCellHandlers {
    /** Texts the household (Text or "Texted ✓" button). */
    onText: TextClickHandler;
    /** Removes the household's texted mark (× button). */
    onUnmark: UnmarkClickHandler;
  }

  /** Values substituted into the message template. */
  export interface MessageContext {
    /** Greeting ("Brother Smith" or "John"). */
    greeting: string;
    /** Recipient first name. */
    firstName: string;
    /** Recipient last name. */
    lastName: string;
    /** Declaration year. */
    year: string;
    /** Scheduling link, or an empty string. */
    schedulingLink: string;
  }

  /** Texted marks: hashed household key to ISO timestamp of the last text. */
  export type TextedLog = Record<string, string>;

  /** Change applied to a copy of the texted marks before they are saved. */
  export type TextedLogChange = (marks: TextedLog) => TextedLog;

  /** Navigator with the optional User-Agent Client Hints platform field. */
  export type NavigatorWithUserAgentData = Navigator & {
    /** User-Agent Client Hints data, when the browser supports it. */
    userAgentData?: {
      /** Operating system platform name. */
      platform?: string;
    };
  };

  /** Why the action stopped itself on a page: the table changed, or no unit was found. */
  export type DisabledReason = 'layout' | 'unit';

  /** One storage key's change, as passed to storage.onChanged listeners. */
  export interface StorageChange {
    /** Value after the change; missing when the key was removed. */
    newValue?: unknown;
    /** Value before the change. */
    oldValue?: unknown;
  }

  /** Storage changes keyed by storage key. */
  export type StorageChanges = Record<string, StorageChange>;

  /** Callback that re-renders the Text column. */
  export type RefreshCallback = () => void;

  /** Mutable state for one active run of the action on a page. */
  export interface SessionState {
    /** False once the action is turned off. */
    active: boolean;
    /** Latest settings, refreshed when storage changes. */
    settings: TithingTextSettings | null;
    /** Resolved unit, or null before resolution. */
    unit: UnitContext | null;
    /** Declaration year the data was loaded for. */
    year: number | null;
    /** In-flight or completed data load for the current year. */
    loadPromise: Promise<void> | null;
    /** True while declarations or contacts are loading. */
    loading: boolean;
    /** Declaration lookups (Tier A), or null. */
    declarations: DeclarationIndex | null;
    /** Directory contact lookups, or null. */
    contacts: ContactIndex | null;
    /** True when the last Directory request failed. */
    contactsFailed: boolean;
    /** Hashed texted-log key for each Directory member UUID. */
    hashByUuid: Map<string, string>;
    /** Texted marks currently in effect. */
    textedLog: TextedLog;
    /** Why the action turned itself off for this page, or null while it is running. */
    disabled: DisabledReason | null;
    /** Warning toasts already shown on this page. */
    warnings: Set<string>;
    /** Pending debounced refresh timer, or null. */
    refreshTimer: number | null;
    /** Table the column was last rendered into, or null before the table loads. */
    table: HTMLTableElement | null;
    /** Checked state of every radio in the table at the last check, to spot silent updates. */
    radioSignature: string;
    /** When the table first looked changed (ms since epoch), or null when it looks normal. */
    layoutSuspectSince: number | null;
    /** Timer that re-checks a suspected layout change after the grace period, or null. */
    layoutTimer: number | null;
  }
}
