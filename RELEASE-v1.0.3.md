# WSET v1.0.3 – Project Deletion

Based on v1.0.2. Installer identity, updater, workspace layout and website engines are unchanged.

## Changes
- Mine nettsteder → Mer → Slett prosjekt, also for archived projects.
- Integrated WSET confirmation names the selected project and displays its exact folder. Cancel has initial focus. No action before confirmation.
- The main process resolves a registered ID and confirms its expected path; only direct ordinary Projects/Archive folders are eligible. Duplicate IDs, stale locations and linked project paths are rejected.
- Electron shell.trashItem handles local recycling. No permanent-delete fallback. If recycling fails the project is retained in the list and an error is displayed.
- An open project must be saved first. Pending property drafts, active operations, connected server sessions and staged template switches block deletion. On success, the active project is closed and the dashboard is refreshed.
- Project register and recent list are refreshed. Backups, exports, templates, modules, server profiles and hosted files are untouched. To recover a recycled project, restore its folder from the Windows Recycle Bin to its original Projects/Archive location, then refresh Mine nettsteder. Its local project ID is retained.
- Server profiles and backups are deliberately retained, not automatically purged. OS recycle-bin availability and retention depend on Windows and the drive.

## Verification
- Node tests with supplied rc.28 project, rc.28.1 template, switch template and local website fixture: 214 passed, 0 failed, 12 skipped (226 total). Six new tests passed; OS recycling simulated by moving to a temporary folder.
- Chromium confirmation, cancellation, failure/retry, dashboard refresh and responsive widths 1400/1040/960 passed using mock IPC. Actual Windows/Electron recycling and active-project closure require acceptance testing. EXE build and live GitHub update not performed in this environment.

## Distribution
`npm install` then `npm run dist`. Manually upload WSET-Setup-1.0.3.exe, WSET-Setup-1.0.3.exe.blockmap and latest.yml to GitHub release v1.0.3 after verifying installation. No automatic upload.
