# WSET Editor v1.0.240 — STEP5 RC3

Development baseline: STEP5 RC2. MAL-12 v1.0.74 STEP5 RC is unchanged. This is a release candidate, not final production acceptance.

## Changes

- Eiendomsregister requires a fresh verified server catalog. Empty server = empty register. Unavailable server = unavailable status, without displaying cached or local XML records. Opening the register refreshes it. No automatic upload of legacy data.
- Import queue identity matching uses the verified server catalog, including an empty catalog. Supplier approvals and updates use temporary isolated XML workspaces rather than persistent local approved XML mirrors. Temporary files are removed after the operation. Original import snapshots and private metadata remain. Legacy local files are retained for controlled migration; own-property XML and legacy helper paths are not fully removed in this release.
- Server deletion uses the existing archive/tombstone transaction, with original data retained privately and records excluded from public output and active register. Selected deletion uses the same operation; shared image files are not deleted. This is logical deletion, not physical erasure of every XML file.
- Import queue toolbar consolidated into four main actions; redundant status dropdown removed; legacy file notice compacted; completed progress indicator hidden.
- Existing operation lifecycle reports actual completed/total/failed counts and phase when available; unknown total or waiting for an atomic PHP response is indeterminate. Non-modal dialog and footer progress use the shared lifecycle. File transfer progress uses actual transfer events.
- Property operation and local-edit gates can coexist. Concurrent writers within the same domain and shared/exclusive operations remain protected. Navigation no longer waits on property operations; background completion avoids replacing a different active workspace. Existing unsaved-draft checks remain.

## Verification

| Test | Result |
| --- | --- |
| Focused suite (new-focus.tap) | 121 passed, 0 failed, 0 skipped |
| Final identity/background subset (identity-final.tap) | 23 passed, 0 failed, 0 skipped |
| Broad RC2 baseline | 974 passed, 93 failed, 260 skipped |
| Broad RC3 final (broad.tap) | 979 passed, 93 failed, 260 skipped |
| Node syntax check of changed core/UI scripts | Passed |

The broad failure-name sets were compared and are identical (93). Test suites overlap; counts must not be added. An older test that expected local automatic-price XML mutation was updated to assert the approved server-only rule, including unchanged local XML and stale checksum rejection. New tests cover gate concurrency and release, safe routing, UI wiring, isolated supplier workspace, and legacy identity handling. SFTP tests use a simulated environment; UI wiring tests are not interactive Electron tests.

## Remaining acceptance limits

- Native Windows/Electron responsiveness, real webhotel publishing/deletion, PHP runtime parity, and visual acceptance remain unverified. No production server was modified in this development environment.
- Independent local operations can proceed while an asynchronous property job is waiting. Project/profile switching, shared server writes and unclassified exclusive writes may still be blocked. CPU-heavy synchronous parsing has not been moved to a worker process; complete responsiveness under heavy load is not guaranteed. Jobs do not continue after WSET is closed.
- Full progress coverage for every long operation and measured improvement of the reported 200-second approval are not established. Individual fact/price changes may still involve sequential requests. Atomic PHP response wait is not presented as invented percentage progress.
- Existing local own-property XML and legacy helpers remain. Full legacy migration/removal and the earlier STEP5 acceptance limitations remain open. Cached/private data may still be used outside the live register, including previous preview behavior.
- Existing 93 broad test failures and 260 skips remain open. Do not treat this package as FINAL.
