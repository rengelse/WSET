# WSET v1.0.334 – UI Improvement: Oversikt
Baseline: WSET v1.0.333. Client-only presentation update, first approved UI phase.

## Approved changes
- Remove the redundant project-status caption above the overview KPI cards; align Driftsmodus / Redigeringsmodus on the same row as the overview tabs. The mode switch remains subject to the existing access rules. On narrow workspaces it wraps rather than overflowing.
- Remove the operational dashboard's Krever oppfølging and Server & tilkoblinger cards, including their obsolete presentation markup and CSS. The separate editing-mode project health panel is retained. Server Manager, property KPI routes, notification data and automatic status polling are unchanged.
- Move the existing Aktivitetssammendrag – siste 7 dager above Varsler in the right column. Existing totals and chart data, legend, and explanatory note are retained; the layout stacks totals above the graph and aligns counts on the right.
- Consolidate affected styles in project-workspace.css; no new stylesheet or override layer. The global style.css audit remains for subsequent approved phases. No changes to backend, IPC, database, property logic, authentication or permission checks.

## Verification
- Node syntax check for app.js; 16 targeted Node tests passed (activity, tasks, project workspace, PIN and permissions).
- Chromium test with actual renderer and simulated IPC passed with full and restricted permissions. Verifies DOM placement, same-row mode controls, all four KPI cards, existing chart points and totals, tasks, notifications and PIN mode transition. Narrow viewport tested. Screenshot uses synthetic data and does not represent production values.
- Test inventory passes, including registration of the new overview test and the previously unregistered v333 browser test.
- No full regression, packaged Windows Electron run or live Alwaysdata verification performed. The older v203 browser script describes the historical layout and is superseded for these layout assertions by the v334 browser test.

Update WSET only. Close WSET, back up, and extract UPDATE over v1.0.333 with overwrite. No files deleted. Property Service remains unchanged; no server deployment required.
