# WSET v1.0.6 – Styled Update Dialogs & Wider Project Cards

Source: v1.0.5 Chromium Locale Optimization.

## Changes
- Program updates now use a single integrated WSET dialog, with installed and target versions and clearly separated cancel, discard and save/approve actions. The property-draft save prompt in the update flow is integrated as well.
- The main process retains the existing update lock and performs the actual project save before downloading. Confirmation is a one-time challenge with explicit valid choices, cancellation on renderer loss/navigation, a five-minute timeout and stale/duplicate reply rejection. No download starts until confirmation succeeds.
- My Websites card grid minimum width increased from 290 to 380 CSS pixels (or 100% on narrow containers). Open, Details, Progress and More fit on one row at normal desktop widths. The More menu opens above the action row without reflowing it. Wrapping remains possible on narrow containers.
- No changes to GitHub release validation, download/installer settings, workspace data, templates or modules. No changes to Chromium language optimization. Other unrelated native dialogs are unchanged.

## Verification
- `npm test` with supplied rc.28.1 template and rc.27 project archives: 243 tests, 230 pass, 0 fail, 13 skipped (missing optional fixtures/dependencies). Node v22.16.0 used for source tests; distribution still requires the declared Node version.
- 5 new Node tests for confirmation lifecycle; existing update coordinator tests pass.
- `python tests/styled-update-v1-browser.py`: mocked IPC, actual update dialog and dashboard styles, confirmation and action row across viewport widths.
- `python tests/project-deletion-v1-browser.py` and `python tests/project-dashboard-rc48-browser.py`: passed.
- Real Windows/Electron installation and IPC confirmation flow must be verified on the user's PC. Updating from 1.0.5 to 1.0.6 still uses the old dialog (the installed version owns it). Test the new dialog on a subsequent real update from 1.0.6.

## Build / manual release
`npm install` then `npm run dist`. Publish tag `v1.0.6` with `WSET-Setup-1.0.6.exe`, `WSET-Setup-1.0.6.exe.blockmap`, `latest.yml` only.
