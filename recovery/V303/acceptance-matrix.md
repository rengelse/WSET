# V303 – Comprehensive Regression Recovery & Final Legacy Removal

Status: test candidate, not production accepted. Baseline V302. No database, MAL-12 or server source change; no intended furniture/rental/UI redesign. CB1 production adaptation deferred.

## Runtime changes
- Three old local property modules removed from `designer/core` and the production file manifest, moved to `tests/legacy-reference` for old tests only. All imports in tests redirected, including browser fixture imports. Program inventory and active import exclusion tested. No customer data deletion. Code measured in designer JS/MJS/CJS/HTML/CSS: 3721162 -> 3704117 bytes, 30240 -> 30151 lines (net 17045 bytes / 89 lines).
- Actual defect: native renderer calls `operations` following unconfirmed `workspace-delete`, but client allowed routes omitted it. Property Service v0.4.5 `runtime/api.php` GET operations and `runtime/bulk-deletion.php` permanentDeletion provide receipt with operation_id, status, type and counts. Now GET only, exact UUID, committed permanent-delete only, valid per-category counts and minimal response. Main applies delete/read/edit/publish rights and category-specific publication rights after response. No automatic replay. No access to other operation payloads.
- Reject malformed JSON envelope (null, arrays, missing data/invalid success) for normal calls and media uploads. Unknown POST acknowledgement explicitly reports unconfirmed outcome. Explicit invalid category rejected before transport. 404 diagnostic retained. Tests use simulated HTTP, not live MariaDB.

## Test recovery and results
- Two old failing tests in transaction-integrity-v271 and queue-category-isolation-v278 replaced with current native acknowledgement/transport isolation checks. Old batch/gateway assertions cannot prove the new PHP transaction, which needs separate service integration testing. Historical tests otherwise preserved.
- Full Node suite: 284 files, 1771 reported tests, 1447 passed, 53 failed, 271 skipped. V302: 1440/55/271. New failure identities: 0. Intermediate run before receipt fix retained separately. No failing test files excluded.
- Remaining failure classification: {'Test startup failure': 22, 'Assertion mismatch / open': 14, 'Removed handler or symbol reference': 17}. Load failures prevent underlying tests from running; headline count is not comprehensive coverage. See CSV for exact diagnosis and follow-up. Skips CSV lists source evidence and all env references in file, which are hints, not definitive per-test requirements.
- 33/33 targeted native/legacy compatibility tests passed. Actual MAL-12 archive supplementary run: 33 passed, 0 failed, 10 skipped (overlapping suite, not added to full count). All five baseline Chromium mock API scripts passed. Added lost-response receipt UI test: Bestått. These do not prove live service integration.

## Open acceptance gates
- Resolve remaining failures by porting tests to current contracts, including cross-module template/renderer suites; don't hide or reinstate dead code. Resolve missing module/fixture dependencies, test historical data restoration against actual customer archives.
- Some legacy helper functions remain, e.g. import-storage-runtime compatibility transforms used by furniture/assistant paths, and old operation gate classifications. Cannot remove blindly. Legacy reference source excluded from executable packaging but still present in source ZIP for testing.
- Node 22.16.0 below package requirement >=22.23.4. Windows/Electron, complete Astro build, live MariaDB/Alwaysdata, real FTP/SFTP, production install and performance not verified. No final acceptance.
