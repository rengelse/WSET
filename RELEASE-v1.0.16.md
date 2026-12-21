# WSET v1.0.16 – Template Library UI Cleanup

Source baseline: supplied v1.0.15 Complete Real Estate Template Collection.

- Removed the library introduction, displayed filesystem path and routine template-count/synchronization message.
- Hide the normal up-to-date active-template banner. Retain update and exceptional status information, including compatibility/conflict warnings, and scan errors. Automatic synchronization is unchanged.
- Removed redundant category/subcategory text from individual cards (group heading remains).
- Reduced card minimum width from 340 to 260 CSS px, grid gaps and card padding. Retain the 16:10 preview format, version and all actions, including compatibility checks, and active-version indicators.
- Gallery-specific layout only. No changes to the core, IPC, templates, modules, publication, other workspaces or update engine.

## Verification
- `npm test` with available real template and project archives: 262 passed, 0 failed, 13 skipped (external fixtures/dependencies unavailable).
- `tests/template-gallery-v116-browser.py`: passed with actual archive cover images and mocked IPC; four columns at 1340/1100 px content width, three at 920, two at 650, one at 350; cover ratio, search, preview, create, folder, import, rollback, update, conflict and scan-error recovery verified.
- `tests/template-versions-rc53-browser.py`: passed; existing version filtering, guarded update workflow and dashboard tests retained; expected routine banner is now hidden.
- Actual Windows/Electron build and installation have not been run here (Node v22.16.0, below package engine requirement).
