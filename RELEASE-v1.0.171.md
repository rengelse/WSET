# WSET v1.0.171 – Windows-Safe Template Activation & Transaction Integrity

Basis: v1.0.170. No website template, website module, webhost, analytics storage or publication pipeline changes.

## Changes
- Before final activation, stop serving project requests, disconnect existing preview connections, await in-flight async work and await video file stream closure. Resume the same preview origin on a clean failure; create the normal new project session after successful activation. Gallery preview shutdown now also waits for asynchronous request work before disposing its staging directory.
- Release fingerprint file handles explicitly. Suspend preview only at activation, not throughout building. Candidate iframe is detached on commit and restored if confirmation is cancelled.
- Bounded retry for EPERM, EBUSY and EACCES during original/candidate moves and rollback/recovery: initial attempt plus up to five attempts after delays of 100, 250, 500, 1000, 1500 ms. No copy/delete fallback, no destination overwrite by design. Persistent locks report actionable instructions; close external programs and try again.
- Flush transaction JSON contents before rename. Retain journal and both trees if rollback is unresolved. Validate original/candidate content and publication backup history, before activation and during recovery. Refuse ambiguous directory states rather than overwrite. Recover before the registry scans at startup. Block further editor operations if recovery or reopening is required. Preserve old schema-1 journal compatibility where unambiguous; older records lack new digests.
- Applies to template update, switch, and design rollback. Original directory including previous Publish, files and caches remains a full local backup on success. Candidate does not reuse generated files. Existing project ID, registry and module approvals remain unchanged.

## Verification
`qa-logs/v1.0.171/activation.tap`: 19 tests, 18 passed, 1 skipped (native Windows). Actual filesystem renames on Linux with injected EPERM/EBUSY, persistent lock, second rename failure, rollback failure, startup recovery, ambiguous root, candidate/source/history changes, EXDEV, and live HTTP preview/file handles. Actual MAL-12 1.0.60 and 1.0.61 files staged as candidate and original, tested commit and rollback; no full template prepare/build on this test. The main activation wrapper is exercised with injected preview and IPC-independent state.

`regression.tap`: 65 tests, 49 passed, 3 failed, 13 skipped. The 3 failures reproduce on v1.0.170 (`baseline-import-failures.tap`): missing legacyTemplateDescriptor, restoreMissingTemplateRuntime, legacyRenderer exports in older test suites. Skips include missing optional older template fixtures, native Sharp, and Windows-only lock test. No new failures in this selected run. Full WSET suite not run.

`browser.log`: Chromium progress/dialog test passed (mock IPC). `six-module-publication.log`: actual MAL-12 .61 and six signed modules, all 11 pipeline stages, 290 public / 130 private entries, 2274 asset refs, Publish/Backup/restore, 418 transfer plan rows. Uses native template rendering/staging, mocked map assets, not full Astro/QuickJS build or live upload. `source-inventory.log`: source allowlist passed.

Node 22.16.0 on Linux, below declared 22.23.4 minimum; native Windows/Electron, real NTFS locking and full Astro/QuickJS not verified. Native Windows test included for execution on Windows. No guarantee of successful rename if another program keeps the directory locked; never delete user backups/journals to bypass. Recovery handles process interruption with the journal; no claim of atomicity across abrupt disk/power failure. No new external dependencies.

## Installation
Close WSET fully. Use full source archive to update the app using the existing build/start method. Preserve the WSET workspace and backups. Start v1.0.171 and allow recovery if a prior transaction exists. Open the project, verify original version, keep modules enabled, run a fresh template update check. If persistent Windows lock remains, close Explorer preview panels, IDEs, terminals with cwd in project, and other processes using those files, then retry. If recovery requires restart, do not modify project or backup folders manually.

Run `npm run test:template-activation` in development. For actual template fixtures set WSET_TEST_MAL60_ZIP and WSET_TEST_MAL61_ZIP to local archive paths; the native Windows test runs only on Windows.
