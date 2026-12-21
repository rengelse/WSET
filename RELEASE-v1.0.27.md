# WSET v1.0.27 – Topbar & Settings UI Cleanup

## Changes
- Replaced the project switch dropdown with a read-only active project indicator. The indicator updates when projects are opened, switched or deleted and displays an explicit empty state when no project is active. Long names are truncated visually; the project path remains available as a tooltip.
- Retained project import, opening, duplication and editable ZIP export in My Websites. Moved Save as template ZIP into the project card's More menu. Template import remains in Template Library.
- Redesigned the application settings popover as aligned menu rows with icons and consistent spacing. Retained the language selector, application updates, workspace and translation settings and their original dialog bindings. Added keyboard dismissal and ensured the workspace action closes the popover before opening its dialog.
- Removed obsolete project dropdown markup, event handlers and scoped styles. Updated the Norwegian, English and Spanish interface labels; active project names are not translated.
- No changes to global navigation, project storage, website renderers, publication logic, distributed templates or Smart Assistant.

## Verification
- Full Node regression suite: 392 tests, 376 passed, 0 failed, 16 skipped (existing missing optional dependencies or historical fixtures).
- All three new focused Node tests passed.
- All 124 JavaScript runtime files passed syntax checks.
- Chromium UI acceptance with simulated Electron IPC: project context (empty/open/switch/delete), preserved project actions including template export, menu alignment at 1920/1440/1040/960 px, keyboard and outside dismissal, three settings dialogs, language switching, template library navigation and import. Also passed existing dashboard and legacy template library browser tests, with the legacy test updated to current UI actions.
- All 154 entries in the application file manifest are present.

## Limitations
The displayed project name continues to use the existing website display name (with project-folder fallback), rather than introducing a new data model. Browser tests simulate Electron IPC; actual Windows installation, native dialogs and production hosting remain outside this verification. Node 22.16.0 was used for local tests; use the package's declared minimum Node 22.23.4 for building. Existing acceptance limitations from prior versions remain unchanged.

## Build and release
Use `npm install` followed by `npm run dist` on Windows. Upload the generated installer, blockmap and latest.yml to GitHub Release `v1.0.27`. Release title: `WSET v1.0.27 – Topbar & Settings UI Cleanup`.
