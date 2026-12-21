# V302 – Regression Recovery & Project Model Consolidation

Status: test candidate, not production accepted. Baseline V301. Actual MAL-12 v1.0.96 fixture.

## Project data boundary
- `propertyDrafts`, `propertyMarkings`, `propertyDevelopments` are excluded from the active project view and local content register, including source snapshots. Historical values are retained in existing JSON, not migrated or deleted.
- Local project writes containing these fields are rejected; original values are merged under the existing revision check and atomic save. Save As preserves the original values. JSON serialization may change formatting, not the historical values.
- Portable project archives retain historical data; template exports and imports strip the three historical fields. Archive tests use synthetic historical records and a real MAL-12 fixture, not customer production archives.
- WSET generation hooks receive active model; underlying Astro project JSON retains historical fields for compatibility. Actual Astro build remains unverified.
- No new property store, no live database changes, no Property Service or MAL-12 version changes. No intended changes to furniture/rentals or layout.

## Test contracts
Four previous failures no longer occur after changing obsolete contracts: three in automatic-price-integrity-v249, one in independent-price-sync-v254. The replacement tests check native routes/scheduler/category and legacy disabled-source/physical XML boundaries. This is not proof of four repaired production bugs. Six new project-model tests use actual storage and ZIP functions. Some other historical test fixtures now seed old fields on disk, rather than calling retired active writes. No failing test files excluded.

## Results
Full Node suite: 283 files, 1766 reported tests, 1440 passed, 55 failed, 271 skipped, zero cancelled. V301: 1431 passed, 59 failed, 270 skipped. No new failure identity by file basename and name. Targeted archive suite: 26 passed, 0 failed, 4 skipped, including all six new tests.

## Open
- All 55 remaining failures and 271 skips recorded separately. Triage is preliminary; some tests import removed APIs, others require examination for actual defects. Do not treat the reduced failure count as acceptance.
- Historical modules property-developments, property-markings and property-parse-cache remain in source; historical reference code remains under tests. Media and compatibility helpers require further review. No physical file removals this release.
- Project migration/restore against actual customer archives and live data not verified.
- Node 22.16.0 below package requirement >=22.23.4. Windows/Electron, full Astro build, browser suite, Alwaysdata, live MariaDB and actual publication not verified in V302.
- CB1 production adaptation remains deferred.

See full logs, JSONL, failure-comparison.json, remaining-test-failures.csv, skipped-tests.csv, targeted-archive.log.
