# WSET v1.0.342 – Unified Property Editor & Resizable Detail Panel

Baseline: v1.0.341, including its build inventory correction.

## Property editor
- Published server properties open the same WYSIWYG renderer and existing field modals as new own listings. The current record is loaded first. The edit pencil is only available for eligible records with native detail and revision. Original ID, category and supplier identity remain intact.
- Existing published records use the revision-checked server edit operation. Only changed fields are submitted. No write occurs on preview or global Save; explicit Publish changes and confirmation are required. There is no separate persisted working copy for published properties in this server version. Unsaved changes can be discarded. Own draft creation and incomplete draft saving are unchanged.
- Published images remain read-only in this renderer. The existing project assignment function remains under Mer / Prosjekt for applicable New properties. Agent assignment on published own Existing properties uses the existing v0.4.12 capability; it is unavailable for supplier listings. Public MAL adaptation for agent rendering is still outstanding from v1.0.341.

## Register detail panels
- Published property detail header, price, icon facts, compact facilities, Information / Images / Description / Mer; the previous extended, financial, source, status and project information remains accessible with existing conditions. Pencil opens the full editor directly.
- Shared register-splitter.js and CSS apply to published properties, both import queues, own adverts, published/pending rental and furniture registers. Default widths retained (335 px desktop, 280 px medium viewport). Same height as register; KPI row unaffected. Drag, keyboard arrows/Home/End and double click to reset; the width is shared locally via localStorage. At narrow widths (1040 px or less) panels stack instead. Closing the detail restores the register width. Own/rental/furniture detail views show the selected draft or public snapshot, not a merged version.
- No changes to PHP runtime, database schema, API or MAL. No server upgrade required for this release; v0.4.12 remains necessary for individual agent assignment on own properties.

## Validation
35 focused Node tests (global KPI, own agent, content registers, packaging, unrestricted drafts, property service deployment). 6 Chromium test scripts: previous WYSIWYG and content-register tests, new unified property, own register, published-own agent and shared register splitter tests. Browser fixtures use simulated IPC; width persistence storage is simulated in the standalone splitter test, pointer drag and redraw are verified in the property renderer. The MediaELX case uses actual PHP normalization. Build source inventory and electron-builder configuration load verified, including registration of the new file. No full Windows NSIS build, complete regression, live database/webhotel or active MAL test. Screenshots are fixture renders without the complete application shell or real property photos.
