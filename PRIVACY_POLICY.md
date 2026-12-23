# Privacy Policy for LCR Tools

**Last Updated:** December 17, 2026

This privacy policy explains how the **LCR Tools** browser extension ("the extension") handles user data. Our core architectural principle is that **your data belongs exclusively to you and your local browser session**.

---

## 1. Core Privacy Principles

- **100% Client-Side Execution:** The extension operates entirely within your local browser. It does not operate any external cloud backend, server database, or remote logging infrastructure.
- **Zero Telemetry and Tracking:** We do not collect analytics, telemetry, user tracking metrics, or crash logs.
- **No Credential Harvesting:** The extension never accesses, prompts for, or handles your Church Account username, password, or authentication credentials. It functions solely within the existing authenticated session established by the authorized user.
- **Calling-Specific Access:** The extension is restricted to official Church domains (`lcr.churchofjesuschrist.org`, `lcrf.churchofjesuschrist.org`, `lcrffe.churchofjesuschrist.org`, and `directory.churchofjesuschrist.org`), which are already protected by Church role-based access control.

---

## 2. Data Collection, Processing, and Storage

### A. Data Read From Active Pages

The extension reads information directly from the active DOM elements of Church webpages to perform user-initiated actions. This includes table rows, member rosters, attendance statuses, calling assignments, and boundary polygons. This information is processed exclusively in transient browser memory to render UI features.

When **Tithing Declaration Texts** is turned on, the LCR Finance tithing declaration page also reads, for the user's unit:

- **LCR Finance declaration data** from the page's own service (same origin, signed-in session): names, declaration status, gender, participant IDs, and member UUIDs. Donation amounts are never kept: if LCR returns them, they are discarded unread.
- **Church Directory phone numbers.** The extension's background script requests the unit's households list from `directory.churchofjesuschrist.org` with the signed-in Church Account session and keeps only names, member and household IDs, head-of-household flags, and phone numbers. Addresses, coordinates, emails, photos, and privacy settings are dropped before the data reaches the page.

Both stay in the tab's memory and are discarded when the page closes or the tool is turned off.

When **Text Campaigns** is turned on, the Member Directory and custom report pages read each visible row's name, phone number, and gender (when shown) from the page itself. No additional requests are made. This stays in the tab's memory and is discarded when the page closes or the tool is turned off.

### B. Local Device Storage (`browser.storage.local`)

The extension utilizes your browser's isolated local storage (`browser.storage.local`) for:

1. **User Preferences:** Functional settings such as preferred geocoding providers, sort directions, modal preferences, and passive tool toggles (`lcr_passive_state_dropdown`, `lcr_passive_tithing_text`, `lcr_passive_text_campaigns`).
2. **Member Photo Cache:** To support **Member Flashcards** and **Download List of Members with No Photo** without repeatedly requesting images over the network, photo endpoints, has-photo flags, and timestamps may be stored in local extension storage.
   - **Strict Isolation:** Data stored in `browser.storage.local` is partitioned by the browser and cannot be accessed by other websites or extensions. It is never synced to your Google Account (no `storage.sync`).
   - **Photo Privacy Opt-Outs:** The extension strictly checks and respects member privacy flags (e.g. `privacy.photo === 'PRIVATE'`). Members who set their photos to private are never cached or displayed.
3. **Attendance Nickname Mapping:** To prevent repetitive clerical matching of common informal names (e.g. "Jon" for "Jonathan"), user-confirmed nickname pairings are stored in isolated local extension storage (`lcr_attendance_nicknames`).
   - **Client-Side Encryption at Rest:** When a Security PIN is configured, nickname mappings are encrypted at rest with AES-256-GCM using keys derived from PBKDF2 (SHA-256, 200,000 iterations, 16-byte cryptographic salt, and 12-byte initialization vector per write).
   - **Local Partition:** Nickname mappings are stored strictly on-device in `browser.storage.local`. They are never transmitted over the network or synced to cloud accounts.
   - **User Verification:** Saved nicknames are never applied automatically to mutate records without human selection.
   - **PIN Authentication & Host Gating:** Unlocking and viewing stored aliases requires entering the user-configured PIN and is gated strictly to Church LCR pages (`lcr`, `lcrf`, or `lcrffe.churchofjesuschrist.org`). The popup refuses to load or display stored nicknames unless both conditions are met.
   - **User Management & Purge:** Users can review, delete individual aliases without deleting entire member mappings, or purge all nicknames through the in-page "Saved Nicknames" manager, More → Manage Aliases, or by resetting their Security PIN.
4. **Calling Group Pairings & Ignored Callings:** To treat equivalent assignments (for example Bishop across Bishopric and Aaronic Priesthood organizations) as a single calling, and to exclude optional assignments such as Temple Worker from the multiple-callings count, user-editable group definitions and ignored-calling toggles are stored in isolated local extension storage (`lcr_calling_groups`, `lcr_ignored_callings`).
   - **No Member PII:** Stored records contain only calling titles, organization names, group labels, and ignore enabled/disabled flags. Member names are never written to these keys.
   - **Local Partition:** Definitions remain on-device in `browser.storage.local` and are never transmitted or synced.
   - **User Management:** Users can add, edit, remove, or toggle these rules from the in-page "Manage Groups" editor, including deleting the built-in presets.
5. **Trip Planner Working Set:** Member names, addresses, and optional coordinates extracted from the Members Moved In report are stored briefly in `tripPlanningData` / `tripPlanningHeaders` so the planner tab can load them. Geocode results are cached by address string in `geocode_cache` to avoid repeat lookups. The last starting address the user saved for a group is stored in `trip_planner_starting_address` so it can be offered for other groups, and the column names chosen for the PDF export (no member data) are stored in `trip_planner_pdf_fields`.
6. **Catalog API Keys:** Mapbox and LocationIQ keys that the extension asks for may be stored in `lcr_api_keys`.
   - **Saved Only on Request:** A key typed into the Trip Planner is used only for that visit unless the user clicks **Save key** (or **Replace saved key**). Nothing is saved automatically, and only one key is kept per service.
   - **Client-Side Encryption at Rest:** Saved API keys are always encrypted at rest with AES-256-GCM using PBKDF2 key derivation. Saving a key requires a Security PIN; if none exists, the user is asked to create one first. Keys saved by earlier versions without a PIN are not used or displayed until a PIN is created, which encrypts them.
   - **PIN-Gated Reveal:** Keys autofilled into the Trip Planner stay masked; revealing one requires re-entering the PIN.
   - **Host & PIN Gated Access:** Stored keys remain on-device, are masked by default, and are never synced. Popup access to view or modify stored API keys requires active PIN authentication and is gated strictly to authenticated Church LCR domains (`lcr`, `lcrf`, or `lcrffe.churchofjesuschrist.org`); the extension refuses to read or display stored keys unless the active tab is on an LCR host.
7. **Security PIN Sentinel & Session Key:**
   - **Verification Sentinel (`lcr_security_pin_sentinel`):** Stored in `browser.storage.local` as an encrypted payload containing a fixed sentinel string. It validates correct PIN entry without storing the PIN itself in plaintext or as an unkeyed hash.
   - **Volatile Session Cache (`lcr_session_unlocked_pin`):** Kept in transient memory and `browser.storage.session` solely for the duration of the browser session so users do not need to re-enter their PIN on every action. It is immediately cleared upon browser restart, manual "Lock Session", or PIN reset.
8. **Tithing Declaration Texts:**
   - **Settings (`lcr_tithing_text_settings`):** Message template, optional scheduling link, greeting style, texting method, when texted marks reset, and an optional unit number. No member data.
   - **Texted Marks (`lcr_tithing_text_log`):** One-way SHA-256 hashes of the unit number and member ID, each with the time of the text, so the page can show who was already texted. No names, phone numbers, or readable IDs. Marks from before the yearly reset date (January 15 by default) are ignored and deleted. In "until the page reloads" mode nothing is stored. Remove one with the × beside it on the page, or clear them all anytime with More → Tithing Declaration Texts → Clear Texted Marks.

9. **Text Campaigns:**
   - **Campaigns (`lcr_text_campaigns`):** Each campaign's name, message, greeting style, and optional link as the user wrote them, plus a random ID and hashing salt, the selected campaign, the texting method, and whether the on-page panel is collapsed. No member data.
   - **Texted Marks (`lcr_text_campaign_marks`):** For each campaign, salted SHA-256 hashes of the phone number (and of the phone number with the person's name), each with the day **Text** was clicked, so every page shows who was already texted for that campaign. Names and phone numbers are never stored in plain text. The hashes are not encryption: because phone numbers have few possible values and the salt is stored with the campaigns, someone with access to this browser profile could recover a number by trying every candidate. Kept until the user removes a mark with the × beside it, uses **Reset marks**, or deletes the campaign. Turning Text Campaigns off keeps campaigns and marks; turn it back on and delete the campaigns, or remove the extension, to erase them.

### C. File Downloads & CSV Export

Features such as **Download Report Data**, **Find Multiple Callings**, **Ward Boundary Audit**, **Members with No Photo**, attendance action logs, and **Trip Planning** generate CSV files directly within your browser using client-side JavaScript. The Trip Planner can also generate a PDF (one page per group, with a map and the columns the user picks) entirely in the browser.

- These files are saved directly to your local computer's download folder.
- **Data Stewardship:** In accordance with Church _General Handbook_ Section 33.8, CSV downloads from **Download Report Data**, **Find Multiple Callings**, **Ward Boundary Audit**, **Members with No Photo**, attendance action logs, and **Trip Planning** (CSV and PDF) prompt a stewardship confirmation before the file is saved. Exported files should be used exclusively for authorized calling tasks, stored securely, and deleted promptly once the task is complete.

### D. Trip Planning Coordinates and Mapping

When utilizing the **Trip Planning** route organizer:

- **Preferred method:** The extension first tries to reuse Church Directory household coordinates (`GET /api/v4/households?unit=`) from the signed-in Church Account session. Name matching happens locally. Matched rows are plotted without sending addresses to any third-party geocoder.
- **Fallback method:** Only unmatched rows send **street address strings** to Nominatim, LocationIQ, or Mapbox. **Member names, phone numbers, email addresses, unit numbers, and member IDs are never attached to or transmitted in these requests.**
- **Tiles:** The map loads raster tiles from the USGS National Map (`basemap.nationalmap.gov`, for US locations) or Esri (`server.arcgisonline.com`, elsewhere) as `z/x/y` image requests that do not include member data. If a Mapbox key is saved, Mapbox Streets tiles are used instead. The same tile requests are made when drawing the maps in a PDF export.
- **Road routing:** Optional Mapbox Matrix requests (travel times between stops) and one Mapbox Directions request per group (the road path drawn on the map) contain coordinates only.

### E. Tithing Declaration Texts

Clicking **Text** copies the message to the clipboard and hands an `sms:` link with the member's Church Directory phone number to the device's messaging app, or shows the number and message to copy. The extension never sends messages itself and sends nothing to any non-Church service.

### F. Text Campaigns

Clicking **Text** copies the campaign message to the clipboard and hands an `sms:` link with the phone number shown on the LCR page to the device's messaging app, or shows the number and message to copy. The extension never sends messages itself and sends nothing to any service. Texted marks are stored only in this browser; they do not sync between devices or leaders.

---

## 3. Extension Permissions Justification

| Permission                                                                                                                        | Type | Justification                                                                                                                                                                                                                                                                |
| :-------------------------------------------------------------------------------------------------------------------------------- | :--- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripting`                                                                                                                       | API  | Enables injection of UI modals, flashcard overlays, and table filters into active tabs upon user invocation.                                                                                                                                                                 |
| `storage`                                                                                                                         | API  | Persists user preferences, calling-group and ignored-calling definitions, attendance nicknames, catalog API keys, trip planner working data, tithing text and text campaign settings with their hashed texted marks, and short-lived photo cache locally within the browser. |
| `https://lcr.churchofjesuschrist.org/*`<br>`https://lcrf.churchofjesuschrist.org/*`<br>`https://lcrffe.churchofjesuschrist.org/*` | Host | Target web application where the extension provides table filtering, export, attendance assistance, and the optional Tithing Declaration Texts and Text Campaigns columns.                                                                                                   |
| `https://directory.churchofjesuschrist.org/*`                                                                                     | Host | Target directory page where the extension provides boundary audits, member flashcard study tools, and Trip Planner household coordinates. The background script also reads shared phone numbers for Tithing Declaration Texts.                                               |
| `https://mltp-api.churchofjesuschrist.org/*`<br>`https://ws.churchofjesuschrist.org/*`                                            | Host | Official Church API and media endpoints used to fetch portrait metadata and load authenticated profile photos for Member Flashcards and No Photo reports.                                                                                                                    |
| `https://nominatim.openstreetmap.org/*`<br>`https://us1.locationiq.com/*`<br>`https://api.mapbox.com/*`                           | Host | Optional Trip Planning fallback geocoding and Mapbox road routing. Address strings only for geocode; coordinates only for routing.                                                                                                                                           |
| `https://*.basemaps.cartocdn.com/*`                                                                                               | Host | No longer requested by the current version (Carto now requires an API key; maps use USGS or Esri tiles, or Mapbox with a saved key). Kept in the manifest for now and scheduled for removal in a future permission update.                                                   |

---

## 4. Changes to This Privacy Policy

If our data handling practices or extension features change, this Privacy Policy will be updated in the extension repository and in the Chrome Web Store and Firefox Add-ons listings.

---

## 5. Contact & Inquiries

For questions, bug reports, or privacy inquiries regarding LCR Tools, please contact:

- **Developer:** Seth Brock
- **Email:** seth@brockefni.com
- **Repository:** [GitHub Project](https://github.com/sethbr11/lcr-tools)
