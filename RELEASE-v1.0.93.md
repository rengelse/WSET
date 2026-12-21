# WSET v1.0.93 – Overview & Navigation Consolidation

Based on v1.0.92; CSS consolidation retained.

- One main navigation item named Oversikt replaces Nettsteder and the former standalone Oversikt.
- First tab: Oversikt (existing project dashboard); then Mine nettsteder, Malbibliotek, Moduler and module-dependent Statistikk.
- Existing active-project data, tasks, shortcuts, project open/resume behavior, no-project startup to Mine nettsteder and module discovery rules retained. Content-only project cannot open the project overview.
- Existing last-tab behavior retained across main navigation. No business logic or backend changes. Navigation help text updated.
- Browser tests adjusted to explicitly select tabs; analytics test fixture updated to the current module catalogue contract.

## Verification
- Node suite: 717 tests, 558 passed, 159 skipped, 0 failed (before final navigation help-text-only substitutions; JS syntax rechecked afterward).
- Chromium with mocked IPC: overview tasks, module discovery, template gallery, topbar/settings, and analytics/navigation cancellation passed. Module management shared navigation passed; isolated module card assertion also fails on v1.0.92. Project lifecycle browser script timed out on customer approval field; same failure reproduced on v1.0.92. No changes to lifecycle functionality.
- Not a full Electron/Windows or all-workspace visual acceptance test.
