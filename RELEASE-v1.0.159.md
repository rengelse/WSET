# WSET v1.0.159 – KPI Comparison & Statistical Consolidation

Baseline: approved v1.0.158. Website Analytics v1.5.2, published runtime, server schema, data collection, template, modules, project/backup and report generation unchanged. 

## Changes
- Automatically request the previous equal-length, adjacent UTC period after the selected period, on initial mount, period change, refresh and periodic update. The existing `Forrige periode` button toggles the detailed comparison table; it is no longer required for KPI comparisons. Previous-day range is anchored to the active batch, including midnight crossings; existing 24h anchoring remains.
- Compact inline KPI deltas for the three redesigned tabs where data is comparable. Green increase, red decrease, neutral unchanged, absolute increase from zero. Exact matched snapshots, matching site identity, fresh/cached status and positive historical evidence required. Entirely empty previous reports cannot establish collection history, so no comparison is shown. Stale/missing data is not interpreted as zero. Period comparison can add one extra report batch per refresh. Validated aggregate reports cannot prove continuous collection across an entire historical period; current calendar day may be partial, and changes in consent/collection may affect comparisons. No invented values.
- Eiendommer: one sortable/filterable Boligpreferanser table replaces four separate panels for price, floor area, plot area and views by area. Count and percentage sort numerically; category and text sort naturally; interval sort within a filtered category follows interval bounds. The table preserves all returned rows, with percentages based on each category's measured registrations, not sums across categories. Partial or unavailable measurement coverage is shown. No new statistics. Compact two-column desktop layout; on narrower widths the table can scroll internally.

## QA
- 41 targeted Node tests passed, 0 failed, 0 skipped, with actual signed Analytics 1.5.2 ZIP and MAL-12 1.0.60 source.
- Chromium browser test passed with validated report fixture and simulated IPC, including automated comparison, increase, decrease, unchanged, zero baseline, missing historical data, previous-report offline failure, sorting, filtering, five viewport widths and all nine tabs, existing markers and PDF/CSV actions.
- Source inventory and syntax checks passed. Windows/Electron and production webhost not tested. The test screenshots contain controlled test data; not live production data. Existing unresolved production property IDs are not modified.
