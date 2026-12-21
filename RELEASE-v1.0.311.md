# WSET v1.0.311 – Feed UI Simplification & Fixed Supplier Model

Baseline: v1.0.310. Scope: locked feed UI specification only. No MAL, PHP runtime, database schema or Server Manager changes.

- Server status panel retains Status, Property Service, Serverversjon and Registerstatus; explanatory line and shortcut removed. Errors remain visible.
- Removed redundant provider identity heading. Tilkobling and Leverandører align in the two-column layout.
- Fixed choices: New = RedSP and HabiHub; Existing (Used) = MediaELX. Same fixed choices in the Synchronisation source selector. Existing independent enable toggles, acquisition modes, configuration, history and feed URL handling retained.
- Select by fixed provider profile and category; reuse a unique non-archived existing feed ID. Archived and unsupported profiles do not generate additional cards. If multiple non-archived matches exist, block configuration writes rather than pick a row arbitrarily. Archived-only profiles can be configured as new non-archived records on explicit save; historical records are not restored/deleted automatically.
- Removed supplier deletion menu, handler, obsolete UI styles and WSET client routes for archive/restore/delete/preview. Main-process feed-save validates allowed category/profile and checks the current feed list before writing. The unchanged PHP service remains backward-compatible; existing server records, schedules and job history are not rewritten or disabled. No database uniqueness constraint or cross-client atomic guarantee is added.
- Ordinary property deletion remains unchanged. Existing APIs and server credentials are unchanged. No SSH or additional features.

Verification: 80 passed, 0 failed, 2 skipped of 82 targeted Node tests with actual MAL-12 fixture; skipped ULS and Manager import tests lack their archive fixtures. Browser regression 22 PASS messages, including archived duplicate, unsupported source, Used isolation, ambiguous duplicates, panel alignment and no destructive calls. Simulated IPC/server, not live CBPM. Node v22.16.0 below declared >=22.23.4. Full WSET regression, Windows/Electron and live MariaDB/Alwaysdata not rerun. See recovery/V311 logs.
