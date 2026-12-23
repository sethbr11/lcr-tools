# Data Protection, Stewardship & Justification Matrix

This document provides the definitive architectural justification and privacy precautions for every action within **LCR Tools**. It ensures that all functionality remains strictly aligned with the principles set forth in the _General Handbook: Serving in The Church of Jesus Christ of Latter-day Saints_ (specifically **Section 33.8: Confidentiality of Records** and **Section 38.8.31: Privacy of Members**).

---

## 1. General Architectural Safeguards Across All Actions

1. **Zero External Server Infrastructure:** The extension does not operate a remote server, external database, telemetry service, or analytics pipeline. All data processing occurs exclusively within the local browser process.
2. **Session Gating & Role-Based Access:** The extension functions strictly within authenticated browser tabs where the user already holds a valid Church Account and an authorized calling (e.g. Bishopric, Clerk, Presidency).
3. **Transient Memory Processing:** With the exception of the short-lived photo cache, user-approved attendance nicknames (encrypted at rest when a Security PIN is configured), catalog API keys (always encrypted at rest with a Security PIN), the Trip Planner working set described in 2.8, the Tithing Declaration Texts settings and hashed texted marks described in 2.10, and the Text Campaigns messages and hashed texted marks described in 2.11, data is processed in transient JavaScript heap memory and discarded when the tab or modal closes.
4. **Zero AI Ingestion of Live PII:** Development and test suites utilize 100% synthetic mock names and dummy data. Real member records are never fed into external AI models.
5. **Client-Side PIN Encryption-at-Rest:** Third-party routing API keys are always encrypted in `browser.storage.local`, and attendance nicknames are encrypted once a Security PIN is configured, using standard Web Crypto AES-256-GCM with PBKDF2 key derivation (200,000 iterations). Access is protected by a user-configured 4–8 digit PIN, ensuring data cannot be retrieved in plaintext from the device disk or by unauthorized local computer users. Unlocked keys reside exclusively in volatile session memory and are flushed upon browser exit or manual session lock.

---

## 2. Action-by-Action Breakdown

### 2.1 `downloadReportData`

- **Ecclesiastical Purpose:** Clerks and secretaries frequently need to compile lists for presidency meetings or statistical analysis. LCR natively provides "Print" and "Download PDF" buttons, but PDFs are inaccessible for spreadsheet analysis.
- **Data Accessed:** Table headers and row cells from visible LCR reports (names, contact info, callings).
- **Storage & Network:** Creates a local CSV/ZIP blob in memory and triggers a standard browser download directly to the user's computer. Zero network requests.
- **Precautions Taken:**
  - Formula injection mitigation (CSV cells starting with `=`, `+`, `-`, `@` are safely escaped).
  - Prompts users with a Handbook 33.8 data stewardship warning prior to download.
- **Handbook Alignment:** Serves authorized calling duties; users are instructed to delete downloaded files immediately after use (Handbook 33.8).

---

### 2.2 `findMultipleCallings`

- **Ecclesiastical Purpose:** Bishoprics and clerks must audit calling rosters to identify members burdened with multiple callings or discover vacant positions.
- **Data Accessed:** Active calling tables across ward organizations.
- **Storage & Network:** Equivalent-calling group definitions and ignored-calling toggles (calling titles and organization names only, never member names) persist in `browser.storage.local` (`lcr_calling_groups`, `lcr_ignored_callings`). Generates optional CSV report on user request.
- **Precautions Taken:** Operates read-only on rendered DOM. No state modification of LCR records. Prompts users with a Handbook 33.8 data stewardship warning prior to CSV download.
- **Handbook Alignment:** Direct fulfillment of clerk calling responsibilities to maintain accurate unit records (Handbook 33.8).

---

### 2.3 `memberFlashcards`

- **Ecclesiastical Purpose:** Leaders, teachers, and presidency members are encouraged to know the names and faces of ward members and youth in their stewardship.
- **Data Accessed:** Member display names and profile photos from LCR Member Lists or Church Directory & Map.
- **Storage & Network:** Photos are stored in `browser.storage.local` with isolated partition keys.
- **Precautions Taken:**
  - **Photos Only:** Members without a directory portrait, with private photos, or with generic silhouette placeholders are excluded from the study deck.
  - **Strict Privacy Enforcement:** Explicitly skips members whose profile privacy is marked `PRIVATE` (`privacy.photo === 'PRIVATE'`).
  - **Automatic 24-Hour Expiration:** Cached photo tokens expire and are evicted after 24 hours.
  - **One-Click Cache Purge:** Provides a visible "Clear Stored Photos" button in the UI.
- **Handbook Alignment:** Respects member privacy choices; prevents persistent unofficial image databases (Handbook 38.8.31).

---

### 2.4 `membersOutsideBoundary`

- **Ecclesiastical Purpose:** Bishoprics have a specific ecclesiastical obligation to ensure members reside within unit boundaries. Manually auditing hundreds of addresses against boundary street maps is error-prone.
- **Data Accessed:** Unit boundary GeoJSON and household addresses from active Directory session.
- **Storage & Network:** Analyzes point-in-polygon coordinates in browser memory via Turf.js. Zero external geocoding calls.
- **Precautions Taken:**
  - Requires explicit user confirmation before initiating reload/audit.
  - If the Directory APIs fail to load, the audit reports the failure instead of showing every household as inside the boundary.
  - Session-only pending flag; auto-cleans session storage upon completion.
  - Prompts users with a Handbook 33.8 data stewardship warning before downloading the audit CSV.
- **Handbook Alignment:** Fulfills ward boundary alignment duties without exposing member data to external mapping tools.

---

### 2.5 `noPhotoList`

- **Ecclesiastical Purpose:** Clerks and photo specialists need to know which members lack directory photos to coordinate portrait days.
- **Data Accessed:** LCR Member Directory rows or Church Directory household records, classified against the shared on-device photo cache.
- **Storage & Network:** Reads and updates `browser.storage.local` photo-cache entries (`lcr_photo_cache`) using the same cache as Member Flashcards. Optional local CSV export. On Church Directory, portrait URLs are probed only when a member is not already cached.
- **Precautions Taken:**
  - **Shared Cache:** Reuses flashcard photo-cache hits so members already classified are not re-fetched.
  - **Photos Privacy:** Directory members with `privacy.photo` marked private are omitted from the missing-photo list.
  - Prompts users with a Handbook 33.8 data stewardship warning before downloading the CSV.
- **Handbook Alignment:** Assists with official unit directory completeness (Handbook 33.8 and 38.8.31).

---

### 2.6 `processAttendance`

- **Ecclesiastical Purpose:** Sunday School and Quorum secretaries spend significant time manually entering attendance tick-boxes in LCR and repeatedly resolving common informal names and nicknames (e.g., "Jon" for "Jonathan", "Beth" for "Elizabeth").
- **Data Accessed:** Sunday meeting attendance tables, user-supplied attendance rosters, and local nickname mappings.
- **Storage & Network:** Dispatches DOM click events to native LCR buttons and writes visitor counts once after human review. Optional user-approved nickname mappings are persisted strictly on-device in `browser.storage.local` (`lcr_attendance_nicknames`). Zero external transmission, zero cloud sync.
- **Precautions Taken:**
  - Detailed diagnostic audit log modal showing every member matched, marked, or unmatched, explicitly noting nickname resolutions.
  - Prompts users with a Handbook 33.8 data stewardship warning before downloading the audit log CSV, then returns to the logs modal and completion summary.
  - **Exact-Only Auto-Marking:** Only exact name matches (middle names ignored) are marked automatically. Close matches are shown as suggestions that a person must confirm, and members who share a name are never auto-marked.
  - **Fail-Safe Page Verification:** Before any click, the action confirms the Members tab, month, class, and Sunday are selected; if any cannot be confirmed it stops without marking anything. Each click targets the button whose label names that member, date, and class.
  - **One Click per Member, Verified:** Each member is clicked at most once per run, every mark is verified afterwards, and dropped marks are retried before review. Pressing Escape stops further clicks and logs any already sent as saved or unconfirmed.
  - **Never Automatic:** Nickname mappings are never applied automatically during the initial auto-mark pass; they require human one-click confirmation in the unmatched review dialog, and LCR marking for those matches is deferred until the user presses Continue.
  - **Single Visitor Write:** Visitor counts from headcount setup and unmatched visitor designations are applied to LCR once after Continue—not incrementally during review.
  - **Full Data Stewardship & PIN Encryption:** Once a Security PIN is configured, nicknames stored in `browser.storage.local` are encrypted at rest with AES-256-GCM using keys derived from that PIN (nicknames saved before a PIN existed are encrypted when it is created). Users can view, individual-delete specific aliases (preserving member mappings if other aliases remain), or clear all locally saved nicknames via the in-page "Manage Nicknames" control or via More → Manage Aliases in the extension popup. Popup access requires both active Church LCR host verification and PIN authentication; stored aliases are never loaded or displayed without unlocking.
- **Handbook Alignment:** Reduces administrative burden on secretaries while ensuring accurate quarterly reporting and maintaining strict data confidentiality (General Handbook 33.8 and 38.8.31).

---

### 2.7 `tableFilters`

- **Ecclesiastical Purpose:** Navigating dense, multi-page ministering and attendance tables is difficult on small screens or during interviews.
- **Data Accessed:** Existing DOM elements rendered in the active LCR tab.
- **Storage & Network:** Strictly client-side DOM manipulation (toggles CSS `display: none`). Zero storage, zero network calls.
- **Precautions Taken:** Completely non-destructive. Hiding a row does not alter underlying Church records.
- **Handbook Alignment:** Lowest-risk assistive UI enhancement; no data copied or extracted.

---

### 2.8 `tripPlanning`

- **Ecclesiastical Purpose:** Bishoprics, ministering companionships, and clerks must plan ministering routes and visits to newly moved-in families.
- **Data Accessed:** Visible name and address columns from the LCR Members Moved In report. When a Church unit number is available, household coordinates are read from the Church Directory households API used by Ward Boundary Audit.
- **Storage & Network:**
  - **Preferred:** Church Directory `GET /api/v4/households?unit=` using the signed-in Church Account session. Matching is performed locally by name. Matched rows receive Church `latitude` / `longitude` and are never sent to a third-party geocoder.
  - **Fallback:** Unmatched rows send **street address strings only** to Nominatim, LocationIQ, or Mapbox. Member names, phones, emails, UUIDs, and unit numbers are never attached to those requests. Results are cached locally by address (`geocode_cache`).
  - **Basemap:** USGS National Map (US) or Esri raster tiles (`z/x/y` only), on screen and in PDF maps. Mapbox Streets tiles if a saved Mapbox key is present.
  - **Optional road routing:** Mapbox Matrix (travel times) and one Mapbox Directions request per group (road path) receive coordinates only.
  - **PDF export:** Generated entirely in the browser (one page per group: map, numbered stops, and the columns the user picks) and saved as a local download.
  - **Storage keys:** `tripPlanningData`, `tripPlanningHeaders`, `geocode_cache`, `trip_planner_starting_address` (last group starting address the user saved, offered when setting another group's start), `trip_planner_pdf_fields` (the column names chosen for the PDF export; no member data), and catalog API keys in `lcr_api_keys`.
- **Precautions Taken:**
  - Church coordinates are preferred so residential addresses are not disclosed to third-party geocoders when a Directory match exists.
  - Geocode and routing requests never include member identity fields.
  - Catalog API keys (Mapbox, LocationIQ) are stored only on this device in `browser.storage.local` and always encrypted at rest with AES-256-GCM (saving a key requires creating or unlocking a Security PIN, and keys are saved only when the user clicks Save); users cannot add custom key names. Popup access to view, edit, or reveal stored keys is strictly gated to active Church LCR domains and requires PIN unlock.
  - Keys typed into the planner are used only for the current visit unless the user clicks Save.
  - Prompts users with a Handbook 33.8 data stewardship warning before CSV or PDF download.
- **Handbook Alignment:** Minimizes third-party disclosure of member addresses while assisting with authorized pastoral visits (Handbook 33.8 and 38.8.31).

---

### 2.9 `autoSyncStateDropdown`

- **Ecclesiastical Purpose:** Clerks and bishoprics recording move-in and move-out records frequently encounter submission errors due to an LCR form framework bug where pre-selected default states (e.g. "UT") are not dispatched to the server unless physically toggled. This tool is designed strictly as a temporary clerical convenience workaround until Church engineering resolves the upstream form state bug in LCR.
- **Data Accessed:** DOM `<select>` elements and address input elements (`street1`, `city`, `postalCode`) within active LCR forms.
- **Storage & Network:** Stores a single boolean user preference flag in `browser.storage.local` (`lcr_passive_state_dropdown`). Zero network transmission. Zero member data stored.
- **Precautions Taken:**
  - **Temporary Lifecycle:** Designed as a temporary workaround for the active upstream LCR defect; once the bug is resolved in Church production systems, this tool will be deprecated and removed.
  - **Passive & Optional:** Off by default; requires explicit user toggle in the extension popup to activate.
  - **Non-Destructive:** Cycles the dropdown value to an alternate state and immediately restores the original pre-selected value using native prototype setters, firing synthetic change events without altering user-intended input.
  - **Single Execution:** Marks synchronized elements (`data-lcr-state-synced="true"`) to prevent duplicate cycles.
- **Handbook Alignment:** Ensures membership records are accurately processed and promptly assigned to the correct ecclesiastical unit boundaries without clerical data entry errors (Handbook 33.8).

---

### 2.10 `tithingDeclarationText`

- **Ecclesiastical Purpose:** Bishops and clerks invite every household that has not yet completed tithing declaration to meet with the bishop before year end. LCR Finance lists declaration status but no contact details, so leaders otherwise look up each phone number by hand.
- **Data Accessed:**
  - The visible declaration table on `lcrffe.churchofjesuschrist.org/tithing-declaration`: each row's name, Full/Part/Non selection, and the participant ID in its donation link.
  - The page's own LCR Finance declaration data (same-origin `POST /api/graphql`, signed-in session): name, declaration status, gender (for "Brother"/"Sister"), participant ID, member UUID, and head-of-household UUID. The extension asks for only these fields; if LCR refuses that request it sends the page's own query, and donation amounts in the reply are discarded as soon as it arrives, unread and never kept.
  - The unit's Church Directory households list (`GET /api/v4/households?unit=`), fetched by the extension's background script with the signed-in Church Account session because the Directory does not answer requests from LCR pages. Before anything leaves the background script, each member is reduced to name, member and household UUIDs, head-of-household flag, and phone number; addresses, coordinates, emails, photos, and privacy settings are dropped.
  - To find the org and unit, the page's own unit data (Next.js page data, then the page's own unit endpoints) or a unit number the user types into settings.
- **Storage & Network:**
  - Declaration records and Directory contacts live only in the tab's memory and are discarded when the page closes or the tool is turned off.
  - `lcr_passive_tithing_text`: on/off toggle (off by default).
  - `lcr_tithing_text_settings`: message template, optional scheduling link, greeting style, texting method, texted-mark reset preference, and optional unit number. No member data.
  - `lcr_tithing_text_log`: one-way SHA-256 hashes of unit number plus member UUID, each with the time of the text. No names, phone numbers, or readable IDs. Marks older than the yearly reset date (Jan 15 by default) are ignored and pruned; in "until the page reloads" mode nothing is written. A single mark can be removed with the × beside it, which deletes only that entry.
  - No new hosts or permissions. Nothing is sent outside Church sites. The extension never sends a text itself: it copies the message and hands an `sms:` link to the device's messaging app, or shows the number and message to copy.
- **Precautions Taken:**
  - **Passive & Optional:** Off by default; turned on from the popup.
  - **Read-Only:** Never clicks, types into, or changes anything on the LCR page; it only appends its own tagged column (narrowing the name column's display width when needed to make room) and puts everything back when turned off.
  - **Fail-Safe:** If the table's headers or rows no longer match the expected layout, the tool removes its column and shows the LCR maintenance notice instead of guessing. A button appears only when a row matches exactly one person (by member UUID, or by a unique name when LCR data is unavailable); otherwise the row shows "No number" with the reason.
  - **No Phone Guessing:** Uses only phone numbers members share in the Church Directory. A household without one gets no button.
  - **Hardened Background Proxy:** The background script answers only this extension's own content scripts running on LCR pages, and only for a digits-only unit number.
  - **Template Limits:** Template placeholders cover greeting, names, year, and scheduling link only; none expose donation or status data.
- **Handbook Alignment:** Uses contact information members chose to share with their ward, only to invite them to a meeting with the bishop, and keeps no copy of it (Handbook 33.8 and 38.8.31).

---

### 2.11 `textCampaigns`

- **Ecclesiastical Purpose:** Bishoprics, presidencies, and clerks regularly reach out to a list of members with the same message (activity or temple night invitations, ministering follow-up, youth or class announcements). Leaders already pull these lists from the LCR Member Directory or a custom report; this tool lets them write the message once and work down the list, seeing who has already been contacted for that outreach.
- **Data Accessed:**
  - The visible member table on `lcr.churchofjesuschrist.org/mlt/records/member-list` or a custom report (`…/custom-reports-details/…`): each row's name, phone number, and gender when the table shows a Gender column (for "Brother"/"Sister").
  - Nothing else. The tool makes no network requests of its own: it does not call the Church Directory, LCR APIs, or any other service. If a custom report has no phone field, the tool asks the user to add Individual Phone (or Household Phone) to the report instead of looking numbers up elsewhere.
- **Storage & Network:**
  - Names, genders, and phone numbers read from the page live only in the tab's memory and are discarded when the page closes or the tool is turned off.
  - `lcr_passive_text_campaigns`: on/off toggle (off by default).
  - `lcr_text_campaigns`: what the user writes for each campaign (name, message, greeting style, optional link), a random campaign ID and hashing salt, the selected campaign, the texting method, and whether the panel is collapsed. No member data.
  - `lcr_text_campaign_marks`: for each campaign, SHA-256 hashes of the campaign salt plus phone number, and of the salt plus phone number plus normalized surname and first given name, each with the day Text was clicked (no time of day). Names and phone numbers are never stored in plain text, and because each campaign has its own salt, the same member produces different hashes in different campaigns. The hashes are not encryption: phone numbers have few possible values and the salt is stored with the campaigns, so someone with access to this browser profile could recover a number by trying every candidate. Marks are kept until the user removes one (× beside it), resets the campaign's marks, or deletes the campaign. Turning the tool off keeps campaigns and marks; turning it back on and deleting the campaigns, or removing the extension, erases them.
  - No new hosts or permissions. The extension never sends a text itself: it copies the message and hands an `sms:` link to the device's messaging app, or shows the number and message to copy.
- **Precautions Taken:**
  - **Passive & Optional:** Off by default; turned on from the popup. The Text column appears only while a campaign is selected in the on-page panel.
  - **Read-Only:** Never clicks, types into, or changes anything on the LCR page; it only appends its own tagged column (narrowing the name column's display width when needed) and adds its own panel outside the page's content, and removes both when turned off. It watches the Show menu's Phone Number checkbox only to warn that hiding it turns off the Text column; it never clicks or blocks it.
  - **Fail-Safe:** If the Member Directory shows a phone column without a Name column, or member rows without readable names, for longer than a short grace period, the tool removes everything it added, stops watching the page, and shows the LCR maintenance notice. Otherwise it adds nothing until it finds the expected columns. While LCR redraws the table, the Text column keeps what it showed for a few seconds at most, and each Text click re-reads its row first and does nothing if the row now shows someone else. When the Phone Number column is hidden from the Show menu, it removes the Text column and asks the user to show it again. Rows without a phone number show "No number".
  - **Page Data Only:** Uses only the phone numbers LCR already shows the leader on that page.
  - **Shared Numbers Flagged:** When a number was already texted for someone else in the campaign (such as a shared household phone), the row says so but still lets the leader decide.
  - **Template Limits:** Placeholders cover greeting, names, and an optional link only.
- **Handbook Alignment:** Uses contact information already visible to the leader in LCR, only for the outreach the leader writes, and stores no names or numbers in plain text (Handbook 33.8 and 38.8.31).

---

## 3. Mandatory Governance for New Actions

Whenever a new action or feature is proposed or modified in this repository:

1. **Justification Entry:** A comprehensive subsection must be added to Section 2 of this file detailing ecclesiastical purpose, data scope, precautions, and Handbook alignment.
2. **Privacy Policy Synchronization:** If any new storage key, permission, or network host is introduced, [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md) must be updated in the same commit.
3. **Synthetic Test Coverage:** Unit and integration tests must exclusively use synthetic placeholders (`John Doe`, `123 Main St`). Real member records are strictly prohibited.
