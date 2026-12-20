/**
 * Action-specific type definitions for Text Campaigns.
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
  /** How the message greets the person being texted. */
  export type GreetingStyle = UtilTypes.GreetingStyle;
  /** User-selected way to send the text. */
  export type TextingMethod = UtilTypes.TextingMethod;
  /** Names and gender used to build a greeting. */
  export type GreetingPerson = UtilTypes.GreetingPerson;
  /** What a row's Text cell shows. */
  export type CellView = UtilTypes.CellView;
  /** Table the Text column is added to. */
  export type TextColumnTable = UtilTypes.TextColumnTable;
  /** Storage changes keyed by storage key. */
  export type StorageChanges = UtilTypes.StorageChanges;
  /** Callback that re-renders the page. */
  export type RefreshCallback = UtilTypes.RefreshCallback;
  /** One choice in a select control. */
  export type SelectOption = UtilTypes.SelectOption;
  /** Footer button of a modal dialog. */
  export type ModalButton = Base.Types.ModalButton;
  /** Visible header labels of a table and their column indexes. */
  export type RelevantHeaders = UtilTypes.RelevantHeadersResult;

  /** Which kind of LCR list the page shows. */
  export type PageKind = 'directory' | 'report';

  /** Message settings a user writes for a campaign. */
  export interface CampaignDraft {
    /** Name shown in the campaign picker. */
    name: string;
    /** Message template with {greeting}, {firstName}, {lastName}, and {link}. */
    message: string;
    /** Greeting style used for {greeting}. */
    greetingStyle: GreetingStyle;
    /** Optional web address used for {link}, or an empty string. */
    link: string;
  }

  /** A saved campaign. */
  export interface Campaign extends CampaignDraft {
    /** Random hex ID. */
    id: string;
    /** Random hex salt mixed into this campaign's mark hashes. */
    salt: string;
  }

  /** Everything saved under the campaigns storage key (user-written settings only). */
  export interface CampaignStore {
    /** Saved campaigns, oldest first. */
    campaigns: Campaign[];
    /** ID of the selected campaign, or null when none is selected. */
    activeId: string | null;
    /** Texting method used for every campaign. */
    textingMethod: TextingMethod;
    /** True when the panel shows only its title bar. */
    panelCollapsed: boolean;
  }

  /** Result of checking editor fields. */
  export interface DraftValidation {
    /** Cleaned-up draft. */
    draft: CampaignDraft;
    /** Message for the first problem found, or an empty string when the draft is valid. */
    error: string;
    /** Editor field the problem is in, or null when the draft is valid. */
    field: DraftField | null;
  }

  /** Editor fields that validation can flag. */
  export type DraftField = 'name' | 'message' | 'link';

  /** Texted times keyed by hashed person key. */
  export type PersonMarks = Record<string, string>;
  /** One campaign's marks: hashed phone key to the people texted at that number. */
  export type PhoneMarks = Record<string, PersonMarks>;
  /** Every campaign's marks keyed by campaign ID. */
  export type CampaignMarks = Record<string, PhoneMarks>;
  /** Change applied to one campaign's marks before they are saved. */
  export type PhoneMarksChange = (marks: PhoneMarks) => PhoneMarks;
  /** A select inside the wrapper that draws its chevron. */
  export interface ChevronSelect {
    /** Wrapper to place in the layout. */
    wrapper: HTMLElement;
    /** The select itself. */
    select: HTMLSelectElement;
  }
  /** Returns an updated copy of a stored value (campaigns or marks). */
  export type StoredValueChange<T> = UtilTypes.StoredValueChange<T>;

  /** Hashed keys a row's texted mark is stored under. */
  export interface MarkKeys {
    /** Hash of the campaign salt and phone key. */
    phoneHash: string;
    /** Hash of the campaign salt, phone key, and person key. */
    personHash: string;
  }

  /** Texted state of one row for the selected campaign. */
  export interface MarkLookup {
    /** When this person was texted, or null. */
    textedAt: string | null;
    /** Latest time someone else at this number was texted, or null. */
    numberTextedAt: string | null;
  }

  /** Column positions found from a table's header labels. */
  export interface HeaderColumns {
    /** Index of the name column, or null when there is none. */
    nameIndex: number | null;
    /** Indexes of phone columns, most preferred first. */
    phoneIndexes: number[];
    /** Index of the gender column, or null when there is none. */
    genderIndex: number | null;
  }

  /** Verified structure of a member list table. */
  export interface PageContract extends TextColumnTable {
    /** Indexes of phone columns, most preferred first. */
    phoneIndexes: number[];
    /** Index of the gender column, or null when there is none. */
    genderIndex: number | null;
    /** Number of page-owned cells a data row needs to reach every column read. */
    minCells: number;
  }

  /** What the search for a member list table found. */
  export type LookupStatus = 'ready' | 'waiting' | 'layoutChanged' | 'missingPhone' | 'phoneHidden';

  /** Result of searching the page for a member list table. */
  export interface TableLookup {
    /** What was found. */
    status: LookupStatus;
    /** The verified table when status is ready, otherwise null. */
    contract: PageContract | null;
  }

  /** Facts read from one member row (kept in memory only). */
  export interface RowInfo extends GreetingPerson {
    /** Number as shown, or an empty string when the row has none. */
    phoneDisplay: string;
    /** Number placed in the sms: link. */
    phoneDial: string;
    /** Digits that identify the number across pages, or an empty string. */
    phoneKey: string;
    /** Normalized surname plus first given name. */
    personKey: string;
  }

  /** Returns a row's hashed mark keys, or undefined while they are being hashed. */
  export type RowKeyLookup = (info: RowInfo) => MarkKeys | undefined;

  /** A member row and the facts read from it. */
  export interface ScannedRow {
    /** The body row. */
    row: HTMLTableRowElement;
    /** Facts read from the row. */
    info: RowInfo;
  }

  /** Result of reading every body row of the table. */
  export interface RowScan {
    /** Rows shaped like member rows. */
    candidates: number;
    /** Member rows that could be read. */
    rows: ScannedRow[];
  }

  /** Row counts shown in the panel. */
  export interface TextedCounts {
    /** Rows texted for the selected campaign. */
    texted: number;
    /** Rows with a phone number. */
    total: number;
    /** Rows without a phone number. */
    missing: number;
  }

  /** What the panel's status line describes. */
  export type PanelStatus =
    | 'loading'
    | 'noCampaigns'
    | 'choose'
    | 'waiting'
    | 'missingPhone'
    | 'phoneHidden'
    | 'unsupported'
    | 'ready';

  /** Why the Text column is not shown: what the table search found, or that hashing failed. */
  export type HiddenColumnReason = LookupStatus | 'unsupported';

  /** Everything the panel shows. */
  export interface PanelView {
    /** Saved campaigns and panel settings, or null while loading. */
    store: CampaignStore | null;
    /** What the status line describes. */
    status: PanelStatus;
    /** Row counts for the ready status. */
    counts: TextedCounts;
  }

  /** Handlers for the panel's controls. */
  export interface PanelHandlers {
    /** Selects a campaign by ID (an empty string selects none). */
    onSelect: (id: string) => void;
    /** Opens the editor for a new campaign. */
    onNew: () => void;
    /** Opens the editor for the selected campaign. */
    onEdit: () => void;
    /** Asks to forget who was texted for the selected campaign. */
    onReset: () => void;
    /** Asks to delete the selected campaign. */
    onDelete: () => void;
    /** Hides or shows the panel body. */
    onToggle: () => void;
  }

  /** Panel elements updated on each render. */
  export interface PanelElements {
    /** Panel container. */
    root: HTMLElement;
    /** Body hidden when the panel is collapsed. */
    body: HTMLElement;
    /** Button that hides or shows the body. */
    toggle: HTMLButtonElement;
    /** Panel title, which shows the texted count while collapsed. */
    title: HTMLElement;
    /** Row holding the campaign picker, hidden until a campaign exists. */
    pickerRow: HTMLElement;
    /** New campaign button. */
    create: HTMLButtonElement;
    /** Campaign picker. */
    select: HTMLSelectElement;
    /** Edit button. */
    edit: HTMLButtonElement;
    /** Reset marks button. */
    reset: HTMLButtonElement;
    /** Delete button. */
    remove: HTMLButtonElement;
    /** Status line. */
    status: HTMLElement;
    /** Campaign IDs and names the picker was last built from. */
    optionsSignature: string;
  }

  /** Called with the saved campaigns after the editor changes them. */
  export type StoreSavedHandler = (store: CampaignStore) => void;

  /** Options for opening the campaign editor. */
  export interface EditorOptions {
    /** Campaign being edited, or null for a new one. */
    campaign: Campaign | null;
    /** Current texting method. */
    textingMethod: TextingMethod;
    /** Called with the saved campaigns after a save or delete. */
    onSaved: StoreSavedHandler;
  }

  /** Editor form controls. */
  export interface EditorFields {
    /** Form element placed in the modal body. */
    form: HTMLElement;
    /** Campaign name field. */
    name: HTMLInputElement;
    /** Message field. */
    message: HTMLTextAreaElement;
    /** Greeting style field. */
    greeting: HTMLSelectElement;
    /** Link field. */
    link: HTMLInputElement;
    /** Texting method field. */
    method: HTMLSelectElement;
    /** Message preview. */
    preview: HTMLElement;
    /** Error line. */
    error: HTMLElement;
  }

  /** Mutable state for one active run of the action on a page. */
  export interface SessionState extends UtilTypes.ColumnSessionCore {
    /** Saved campaigns, or null until loaded. */
    store: CampaignStore | null;
    /** True while the campaigns are loading. */
    storeLoading: boolean;
    /** Marks of the selected campaign. */
    marks: PhoneMarks;
    /** Hashed mark keys by campaign, phone key, and person key (memory only). */
    keyCache: Map<string, MarkKeys>;
    /** True while mark keys are being hashed. */
    hashing: boolean;
    /** True once the action stopped itself because the page layout changed. */
    disabled: boolean;
    /** Table shape at the last Text column render, or null when the column is not shown. */
    settledShape: TableShape | null;
    /** When LCR started redrawing the table (ms since epoch), or null when it is not. */
    holdSince: number | null;
    /** Timer that re-checks the table once the redraw wait is over, or null. */
    holdTimer: number | null;
    /** Campaign whose marks are in marks, or null while they load. */
    marksCampaignId: string | null;
    /** True once hashing failed; the Text column then stays off instead of retrying. */
    hashFailed: boolean;
    /** Removes the page observer and listeners, or null once they are removed. */
    stopListening: CleanupFn | null;
  }

  /** Outcome of asking to delete a campaign. */
  export interface DeleteOutcome {
    /** True when the user confirmed. */
    confirmed: boolean;
    /** The saved store after deleting, or null when cancelled or not saved. */
    store: CampaignStore | null;
  }

  /** Shape of the member table, used to tell LCR mid-redraw from a settled table. */
  export interface TableShape {
    /** Page URL the table was read on. */
    href: string;
    /** Page-owned header cells. */
    headerCells: number;
    /** Page-owned cells in the first member row, or 0 when no row was readable. */
    bodyCells: number;
    /** Member rows with a phone number. */
    phoneRows: number;
  }
}
