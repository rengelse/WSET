# WSET v1.0.18 – Project Transaction & Safety

Source baseline: user-confirmed WSET v1.0.17. Stabilisation phase 1; audit findings 005, 010, 013, 014 and 028.

## Changes
- Protects project saves and copies with an exclusive per-project filesystem lock and immutable input snapshots. Stale revisions are rejected; the revision is checked again before atomic replacement of website.json. The backup contains the exact previous bytes.
- Rolls back managed property-feed XML and newly created property images when a handled save failure or revision conflict occurs. Existing supplier files are preserved.
- Adds a project-operation gate and per-opening project session guards to prevent stale editor operations from applying to another project. Project switches and application shutdown/update are guarded during tracked operations. Conflicting operations fail explicitly rather than being silently queued.
- Stages project copies in a separate sibling directory, validates before making the copy visible, rejects unsafe or non-empty destinations and excludes known credentials, cache, lock files and local project identity.
- Uses shared path validation for preview files, project manifests, selected media imports and draft images. Rejects symbolic links, traversal and paths outside the allowed root without relaxing the existing preview security policy.
- Includes new runtime modules in the explicit Windows packaging allowlist. No global UI redesign, template changes or Smart Assistant changes.

## Verification
- Full Node regression suite: 296 tests; 281 passed, 0 failed, 15 skipped (historical archives/modules, project fixtures and unavailable Sharp runtime).
- New transaction/safety suite: 21 passed, 0 failed, 0 skipped, including save conflicts, independent-process locking, external edit during staging, feed rollback, unsafe path checks, operation/session guards, and save/copy tests using all ten actual real-estate template ZIPs.
- JavaScript syntax checks passed. Packaging allowlist tests passed. Test environment: Linux, Node 22.16.0 (below package engine requirement >=22.23.4).
- Logs: qa-logs/v1.0.18-node-tests.txt and qa-logs/v1.0.18-transactions.txt. Test fixture environment variables are defined in the test source; fixtures are intentionally not bundled.

## Limits and acceptance
- The lock coordinates cooperating WSET save/copy processes; it is not a universal operating-system lock against arbitrary external writers. An external edit in the final check-to-replace interval remains possible. This is not a crash-atomic multi-file transaction or a complete filesystem sandbox against an adversarial local process.
- A hard process termination may leave a lock or temporary files. Never automatically steal a stale lock. After confirming that no WSET process or other writer is active, preserve a backup and inspect `<project>/project/.wset-write.lock` before manually removing that lock. Do not remove a live lock. Full crash recovery and complete backup/restore belong to phase 3.
- Actual Windows/Electron IPC, Windows junction handling, Sharp image processing and packaged installer/update acceptance remain unverified in this environment. Before release, test concurrent saves, project switches during import, close/update during writes, save-as and recovery after a failed save using disposable project copies. Use the supported Node engine to build and verify the package.
- Video range support, codec validation, live preview refresh, full media undo and dynamic preview functionality are intentionally deferred to phase 2. This release does not change publishing or template/module contracts.

## Build and release
```powershell
npm install
npm test
npm run dist
```
Tag: `v1.0.18`
Title: `WSET v1.0.18 – Project Transaction & Safety`
Upload the generated setup executable, blockmap and latest.yml from dist after local Windows acceptance. No Windows installer was built or published by this audit environment.
