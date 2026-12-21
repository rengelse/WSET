# V305 – Native Test Contract Migration & Dependency Cleanup

Status: test candidate; final acceptance blocked. Baseline V304. Native MAL-12 v1.0.96 root and original archive supplied. No MAL, Property Service, SQL or customer-data edits.

## Results
- Full Node suite: 284 files, 1814 outcomes: 1494 pass, 47 fail, 273 skip. Exit code 1. V304: 1476 pass, 48 fail, 269 skip.
- Four prior startup failure identities removed by actual migration of test code; three newly observable failures (native furniture neutral price markup), leaving 13 startup failures and 34 other failures. No old failing files removed from inventory. Counts are not equivalent test denominators; no claim of four runtime bugs fixed.
- Targeted pre-final-label runs: catalogue/language 10 pass / 0 fail / 2 skip; website/currency 8 pass / 3 fail / 2 skip. Full test confirms current source. See logs and dependency-review.md. No browser-suite rerun; HTTP preview tested using Node VM test executor, not production QuickJS.
- Remaining old IPC classifications retained pending test migration; removed only the unreferenced feedRoute helper. No entire program file deletion. No changes to active permissions or business logic.
- Missing commercial Currency module archive and actual historic archives; skip CSV identifies available reasons and environment hints, not definitive cause per test. Node v22.16.0 below package minimum >=22.23.4. Windows/Electron, full Astro build, production QuickJS, Sharp, live MariaDB, FTP/SFTP and Alwaysdata not verified.

## Next
Resolve observed native furniture price markup contract separately, migrate remaining 13 startup-failure files (many require real other native templates/archives), verify independent assertions and remove unused route classifications only after their current tests and actual transaction paths are understood. Investigate all remaining failures and skipped coverage before acceptance.

Reproduce: `node scripts/run-active-tests.mjs --mal-root <MAL12-root> --mal-archive <MAL12.zip> --report-dir recovery/V305 --concurrency 5`
