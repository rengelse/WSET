# WSET v1.0.335 – UI Improvement & Property Register Consolidation
Baseline: v1.0.334. Client-only presentation update.

- Eiendommer: shared Overview-style heading, underline tabs and actions; three top tabs: Publiserte eiendommer, Importkø, Annonser.
- Published register uses shared KPI foundation (minimum height 98 px, common icon and typography), preserves existing category filters and all selection/deletion guards. Oppdater with refresh icon.
- Importkø uses separate New/Existing category selector with original independent mode/queue handlers, all ten existing status filters, no KPI cards or provider caption. Godkjenn og publiser and selection-clearing are in Handlinger, with original guards and confirmation. Selection count beside selector.
- Annonser: compact original three status filters, no KPI cards, shared table/column pattern with reference, price, own source, status, last modified; edit via title. Existing draft readiness, query, filters, grid view and pagination retained. Refresh is a visible Oppdater action; publication inside Handlinger. No changes to published-own editing restrictions or server draft validation.
- Shared presentation helpers for table, footer, status filters and action menu. Existing per-register data adapters and event handlers remain separate. Shared base KPI styles moved from project-workspace.css into style.css; redundant action-menu/checkbox rules consolidated. style.css grows from 172742 to 174957 bytes, project-workspace.css shrinks from 12473 to 12039 bytes (net +1781 bytes). Other workspaces will adopt the shared KPI foundation in their own approved phases; no comprehensive CSS audit claimed.
- No backend, Property Service, database, IPC, or server changes. No files deleted.

## Verification
Five current Chromium fixture scripts passed: v333 extended-property, v328 own-register, v292 global-queue, v313 feed-publication and v334 overview. Tests include three tabs, ten status filters, shared KPI and 18px checkbox presentation, correct category and row on publishing from menu, cross-page selection, independent categories during feed acquisition, publication readiness and empty draft save/reopen. All IPC simulated; v333 uses a real PHP-normalized fixture. 17 targeted Node tests passed, one original XML fixture test skipped. Test inventory and JS syntax check passed. Older v287 browser test stopped on readonly supplier name (unchanged feed settings code, historical contract); no pass claimed. Other historical browser scripts may still assume pre-v335 tabs/buttons. No full regression, packaged Windows Electron run or live Alwaysdata test performed.

Update only WSET. No server deployment. Close WSET, back up, extract UPDATE over v1.0.334 with overwrite.
