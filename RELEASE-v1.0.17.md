# WSET v1.0.17 – Module Library UI Cleanup

Source baseline: user-confirmed v1.0.16 Template Library UI Cleanup.

- Websites → Modules is a global library, independent of the active project. The catalogue IPC no longer resolves or exposes the selected project's assignment state. No active-project panel, assigned module cards, duplicated library heading, project action buttons or introductory text.
- Compact responsive cards: module name, icon, description, latest available version and number of imported versions. Details show individual versions and checksums; More contains explicit version selection and reversible archiving. Pending ZIPs, archived versions and warnings appear only when relevant.
- Import in the module library remains non-attaching. Existing archive/restore validation and dependency protection are unchanged. No modules or project files are deleted or migrated.
- Settings → AI-chat retains its existing on/off, installed version selection, configuration, and removal actions. The import shortcut is replaced by Open module library. Existing publication-dialog import fallback remains unchanged. Smart Assistant code and publication safeguards are unchanged.
- No changes to templates, the template gallery, installation configuration or updater.

## Verification
- `npm test` with available real template/project ZIP fixtures: 262 passed, 0 failed, 13 skipped.
- `tests/module-management-v1-browser.py`: shared navigation, empty library, remembered tab, compact cards at 1440/1040/960/600 px, identical library across mock projects, non-attaching import, details, archive cancellation, dependency protection and restoration passed in Chromium with mocked IPC.
- JavaScript syntax checks passed. Actual Windows build, Electron IPC, real module archive import and settings-to-library workflow on Windows remain to be verified. Node v22.16.0 in test environment is below the package engine requirement.
