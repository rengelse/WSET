# WSET 1.0.301 — Residual Legacy Purge & Regression Recovery

Basis: v1.0.300 FULL SOURCE; MAL-12 v1.0.96 and Property Service v0.4.5 fixtures. No change to the external service, template, database, CB1 or production data.

## Changes
- Removed 15 legacy modules from designer/core and the application packaging inventory. Their historical implementations are retained under tests/legacy-reference solely to preserve existing tests; these are not imported by designer or shipped by the app manifest. This is isolation from the application, not a claim of zero legacy text in the source repository.
- Removed local XML preview reader and local property/draft image/listing HTTP handlers. Historical route URLs return 404; native preview accepts only server-source results. Native draft map and unrelated media routes retained.
- Ordinary media catalogue no longer reads archived property draft photos. Original project data and files are not modified or deleted.
- Website generation requires native runtime for enabled property pages throughout processing. Removed legacy marking patch path. Independent manual archive validation still supports historical formats when explicitly requested.
- Publishing workspace directs New/Existing to the native import queue, and no longer offers the old XML FTP options. Website, Furniture and Rentals FTP workflows remain.
- Updated obsolete test contracts in place; preserved historical implementation tests under the separate test-reference directory. No failing test file excluded from the active manifest. Four new tests cover runtime exclusion, archived media preservation, native-only HTTP preview and generation contract.

## Audit status
| ID | Current status |
|---|---|
| F01 | Prior correction retained; live test pending |
| F02 | Native generation contract strengthened; complete Astro build pending |
| F03 | Prior local publication correction retained; actual FTP/SFTP pending |
| F04 | Local preview implementation removed, server-only fixture verified |
| F05 | Prior native status correction retained; live test pending |
| F06 | Further UI consolidation; all workflows not verified |
| F07 | Prior IPC cleanup retained; full Electron permissions test pending |
| F08 | Ordinary media read removed; historical project model/archive fields and migration verification remain |
| F09 | Prior native analytics correction retained; live test pending |
| F10 | Deferred CB1 production configuration by agreement |
| F11 | Prior gateway recovery retained; actual clean installation and private service setup pending |
| F12 | Old runtime patch removed from generator; explicit historical archive verification retained |
| F13 | Manifest contains all 282 Node test files; 165 browser scripts separate |
| F14 | Open; see regression comparison and exact failures/skips |
| F15 | Live server, concurrency, capacity, Windows/Electron not verified |
| F16 | Historical archive migration, real backup/restore and ID preservation not accepted |

## Remaining risk and next gate
- Historical model/archives, credential migration and the independent historical publication planning helper still need a deliberate preservation/removal decision and migration tests. Do not delete customer data or obsolete-format imports indiscriminately.
- Test-only legacy-reference is not an active register or fallback. Its eventual deletion requires replacing relevant historical test coverage with explicit migration fixtures.
- Some test contracts refer to retired IPC or old renderer exports. Others need environment/fixture investigation. A stale test is not automatically safe to delete; confirm the equivalent native acceptance test or repair the actual defect.
- Node v22.16.0 is below the declared minimum v22.23.4. Full Windows/Electron, actual Astro build and Alwaysdata publication/MariaDB testing are not performed here. Browser inventory not fully exercised. No release acceptance.

## Completed Node regression run
282 files: 1,431 pass / 59 fail / 270 skipped (1,760 reported tests). Exit 1. v300 reference: 1,423 / 63 / 270. Four former failure identities disappeared after updated native test contracts; zero new failure identities. See failure-comparison.json, remaining-test-failures.csv, skipped-tests.csv and complete logs. No exclusions added. This is not final acceptance.

Five targeted Chromium suites exited 0. Logs in browser/. Final focused Node run after last display-path edit is in final-focused.log.
