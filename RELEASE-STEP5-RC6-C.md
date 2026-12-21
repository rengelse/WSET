# WSET v1.0.240 — STEP5 RC6-C — Runtime Consolidation

Status: implementation delivered for testing; not final approval. Baseline: RC6-B TRANSACTION source ZIP. Product/scope freeze unchanged. MAL-12 v1.0.74 STEP5 RC4 TRANSACTION unchanged. No production deployment.

## Runtime changes

- `designer/core/project-operation-gate.cjs`: reuse central scheduler for low-level `server-io` lease, guard ancestor self-wait, support detached transition cleanup. Resource classes remain distinct to avoid blocking unrelated local reads.
- `designer/core/server-manager.mjs`: remove private FIFO/pump, route server IO through shared gate injected by main, keep lease until detached transfer and cleanup complete, retain captured scope/profile/session, report transport task through common lifecycle. Standalone manager creates fallback gate only when no gate is injected. Local browsing does not need remote lease; preparing the Publish folder uses project storage protection.
- `designer/core/operation-lifecycle.cjs`: attach transfer activity to initiating job with stable identity, cancellation and completion tracking.
- `designer/core/property-operation-queue.mjs`: serialize persistence per project, test exact captured target before processing, retain durable job records. Failed job does not consume next independent job.
- `designer/core/property-url-feeds.mjs`: select due feeds and permit one supplier per lease.
- `designer/main.cjs`: inject shared scheduler; common activity list; validate project/connection before queued work; process one durable property operation per timer lease; release between suppliers; preserve permissions and stop new scheduled work when closing; queue license-revocation cleanup at a safe transition boundary.
- `designer/ui/server-workspace.js`: allow local browsing/selection during remote transfer, retain mutation safeguards, avoid duplicate aggregate progress meter when global tray exists.

No changes to approved navigation, module distribution, licensing rights, MAL-12 runtime or server infrastructure.

## Evidence

Node v22.16.0 (below declared minimum >=22.23.4). Full command: `node --test --test-concurrency=8 tests/*.test.mjs`. 236 Node test files. Test process exit 1 from existing failures. Raw logs in `qa-logs/step5-rc6-c/`.

| Check | Baseline RC6-B | RC6-C |
|---|---:|---:|
| Node tests | 1387 | 1394 |
| Pass | 1035 | 1042 |
| Fail | 92 | 92 |
| Skip | 260 | 260 |
| Cancelled | 0 | 0 |

All 92 failed test names compared as sorted multisets; no differences. Existing failures are not waived. Focused tests 80 pass, 0 fail/skip. Seven new tests: five in `tests/rc6c-runtime.test.mjs` and two in `tests/server-manager-rc41.test.mjs`. Includes held transport with shared scheduler/lifecycle, local browse and editor gate, queue isolation, safe revoke transition, one-feed lease and shutdown cleanup. Simulated transport and temporary local files, not live host. Chromium checks on actual renderer with mocked IPC: `tests/rc6c-server-browse-browser.py` and `tests/rc5-queue-view-browser.py` passed. Syntax of changed JS and source inventory passed. Raw full, focused, browser, syntax and failure comparison logs provided. Interrupted earlier full runs not included; final full run completed.

## Remaining acceptance requirements / limitations

- One active project and server connection remain. Switching projects waits for the current conflicting operation to reach a safe boundary; it does not wait for all pending durable jobs. Jobs on inactive projects do not continue in the background. Reopen/reconnect correct project to resume.
- Shared resources still require exclusive access. Project export and other conflicting writes may wait. Not all IPC handlers have been individually exercised concurrently. Same-property duplicate pending/failed edits remain guarded; no automatic rebase.
- Durable queue is not removed; it is job data and crash recovery, not an independent server scheduler. Processing one job per lease may add timer delay and server refresh overhead; incremental sync belongs to RC6-D. Separate dialogs for other workflows have not been exhaustively checked for progress duplication.
- No Windows/Electron end-to-end or live server test in this delivery. Browser test uses mocked IPC and transport test uses a simulated server. RC6-B real PHP/XML + SSH/HTTPS activation and concurrency/recovery gate remains open; PHP extensions DOM/XMLReader/curl previously missing. No claim that RC6-B or RC6-C is finally approved.
- RC6-E must resolve/classify 92 existing failures and 260 skipped tests with evidence and complete integration checks. No additional feature work.
