# WSET v1.0.343 – Property Editor UI Refinements

Baseline: v1.0.342.

## Approved changes
- Annonser list view: removed the Handlinger column and its per-row Rediger buttons. Select an advert and use the pencil in the existing detail panel. The top Handlinger menu and card/grid view remain unchanged.
- Own-ad creation/editing and published-property WYSIWYG editing: moved the existing return button to the right end of the main property tab row. It retains the original return destination, delegated click handler and unsaved-change checks. Disabled while the editor is busy. No changes to the existing language/translation controls or image administration.
- No changes to server runtime, API, database, publication, agent assignment or other registers. No new production files. Version and footer updated to 1.0.343.

## Validation
35 focused Node tests passed. Six Chromium scripts passed (own-register-v342, unified-property-v342, published-own-agent-v342, register-splitter-v342, wysiwyg-property-v341, property-own-register-v328). Updated tests exercise selection and the detail pencil instead of removed row buttons. New assertions verify nine table columns, no inline edit buttons, one return action on the main tab line, and no return action on the editor toolbar. Chromium uses simulated IPC; full Windows NSIS build, complete regression suite and live server tests were not performed. Build source inventory and electron-builder configuration verified.
