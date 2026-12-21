# WSET v1.0.166 – Professional Reporting & Analytics Insight Engine

Baseline: v1.0.165. Website Analytics module and templates unchanged.

- Sammendrag uses the approved structure: four report activity KPIs, activity chart, report type distribution, three lower columns. Counts of saved PDF/XLSX reports come from project archive metadata. Successful history opens and copies are recorded locally from this version only; previous opens/copies cannot be reconstructed. CSV raw exports and preview drafts are not counted. Activity timestamps are bounded per report (1500 per action type); archived document bytes remain immutable.
- Deterministic local NO/EN/ES insight rules generate observations, prioritized follow-up and conclusion in PDF/Excel. No external AI or forecasts. Missing/stale reports are excluded; trends require compatible adjacent periods and sufficient counts for interpretation. Rules are review thresholds, not industry benchmarks. Analysis is optional. Existing four report types preserved.
- PDF improves title, typography, tables and analysis/conclusion section; first page combines title and summary. Some detailed dimension names remain technical. Preview still opens separately. No separate photographic cover introduced.
- Runtime updater recognizes exact known v1.5.1/v1.5.2/v1.5.3 server fingerprints. Direct 1.5.1→1.5.3 changes five runtime files; 1.5.2→1.5.3 changes three. Database/configuration/identity/read token not replaced; updated runtime may create additive rolling tables. Unknown/missing files are diagnosed, not overwritten. No downgrade. Backup and rollback behavior retained. Existing report-access authorization and administrative file-access checks retained.

## Verification
- 11 runtime tests passed with actual signed packages and simulated server transport/API.
- 16 insight/presentation/report archive tests passed (27 targeted Node tests total; zero failures/skips).
- Chromium browser test passed across all nine analytics views and five widths, with simulated IPC.
- Real SQLite additive schema/rolling-window test passed; original history retained.
- Five-page A4 sample generated with actual report HTML using Chromium and visually reviewed. Sample contains fixture data, not live analytics.
- Source inventory verified. Native Windows/Electron and production webhotel/PHP PDO execution not verified. Full project-wide test suite not rerun; historical test issues not assessed in this release.

Before production update: back up private analytics database and configuration. Select signed 1.5.3 module, then use Installer/reparer Analytics. If unknown-runtime message remains, inspect the new file-level diagnostic; do not reset or overwrite the database.
