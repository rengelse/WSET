# WSET v1.0.250 – Automatic Price Synchronization & Queue UI Integrity

Baseline: distributed WSET v1.0.249. MAL-12 v1.0.79, licensing and modules unchanged.

## Automatic price synchronization
- Preserve the supplier timestamp from XML; separate the operator modification timestamp (`operatorModifiedAt`). Non-price manual edits no longer cause valid feed prices to be rejected as stale. Manual price/currency overrides, category changes, supplier restrictions and unresolved identities remain protected.
- Scheduled background reconciliation works independently of navigation and the import-queue IPC. It checks each validated source snapshot separately against the authoritative server register and uses the existing authenticated transaction. No new website generation or approval of ordinary price changes is needed.
- Existing validated snapshots are rechecked once after upgrade, including snapshots previously considered reconciled. Successful snapshots are not continually reprocessed. No automatic work for disabled sources or invalidated snapshots.
- Failed or uncertain price publication is retried after a fresh server read, with 1, 2, 4, 8 and at most 15 minute delays; a lost reply is verified without writing the same price twice. Failure causes and verified price details (old/new price, currency, reference and verification time) are recorded in the existing private synchronization history. An unconfirmed reduced badge is recorded as an error rather than claiming success.
- If disconnected, only reconnect to the previously verified SFTP profile with stored credentials and pinned SSH host key. No silent new host approval, target adoption, or register initialization. Existing licence, project and category permissions remain enforced. Failed local scheduled feed downloads/register preparation retry after 15, 30 or 60 minutes, rather than postponing the whole sync for one day. Successful feed downloads retain the configured daily interval.
- Server mode continues to use MAL-12's existing PHP cron and authenticated price batch. The server-mode PHP cron remains on its existing schedule, including its failure policy; no PHP update is shipped. The full live PHP cron and transaction cannot be tested in this environment. The desktop-side server batch contract was regression tested.

## Queue UI
- No eligible source or manual XML: disabled Update queue button, no full queue job, manual XML import stays available.
- Distinguish no configured feed, configured but disabled, enabled but not yet validated, empty queue, and empty search/filter selection. The queue is a review view and does not initiate automatic price writes.

## Validation
- 162 selected Node tests passed, no failures/skips. New tests include simulated remote XML transaction through the actual guarded WSET writer after manual non-price edit, temporary transport failure, then a price reduction and a price increase, without opening the queue. Tests also cover lost response, subsequent authoritative read, retry/backoff, source isolation, and queue state.
- Three actual Chromium renderer tests with simulated IPC passed: disabled refresh/no queue job, distinct empty states, and active queue filtering.
- One existing static test (RC3 navigation) failed identically in v1.0.249; its assertion was updated for the existing extra `queueChecking` guard. Existing v249 no-retry test expectations were updated to assert the new controlled retry behavior.
- Syntax, application file inventory (292 approved files), Electron Builder configuration and ZIP integrity checked. No Windows NSIS build, real Electron scheduler runtime, live SFTP/PHP or original production feed/metadata for N8638 verified. Production verification remains necessary.
