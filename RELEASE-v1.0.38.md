# WSET v1.0.38 – Analytics Workspace Integration

## Improvements
- Added project-scoped Website Analytics activation and a dedicated Statistics workspace.
- Added consent-controlled traffic collection to generated static HTML pages using the approved Website Analytics v1.0.1 payload.
- Added estimated visit and page-view totals, daily trends, page rankings, language, traffic source and device breakdowns.
- Added 7/30/90-day reports, manual refresh and automatic refresh while the workspace is open.
- Added explicitly approved HTTPS origins, encrypted read credentials and a separate private server configuration export.
- Added per-project SQLite report caching and preservation of the last successful report on synchronization failures.
- Integrated approved analytics assets into offline generation, Publish, Backup and publication verification without exposing persistent private analytics storage or desktop module files.
- Added payload hash pinning; imported desktop code is not executed.

## Quality assurance
- Full regression: 455 tests, 439 passed, zero failures, 16 skipped.
- Targeted regression: 13 passed, zero failures, including actual module import, hash tampering, SQLite cache and Analytics ON/OFF offline generation with Nordic Modern and Professional Services.
- Chromium: consent approval, refusal and withdrawal, dashboard fixture rendering, cached data on synchronization failure, four viewport widths. IPC/API transport and browser consent storage/origin simulated.

## Limitations
- Live Windows/Electron, OS credential encryption, PHP PDO database integration, hosting and full Astro production builds are unverified. Test Node version is 22.16.0, below the production engine requirement.
- Initial server configuration must be installed separately outside the webroot; subsequent page mapping updates are manual. MySQL is configured on the server. No key rotation, domain change or storage migration UI.
- Static HTML page traffic only; no dynamic property detail, search, AI or conversion analytics, and no unique visitor claim.
- Analytics v1.0.1 payload hashes are explicitly approved; future versions require integration review. The initial trusted dashboard/API adapter is host-owned rather than executable imported UI.
- No template or module update required. Do not deploy to production without staging acceptance.

See ANALYTICS-WORKSPACE-v1.md for setup, updates, disabling and server storage protection.
