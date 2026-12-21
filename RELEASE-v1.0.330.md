# WSET v1.0.330 – Settings & Feed Configuration Management

Development candidate. Baseline v1.0.329.

## Changes
- Contact form settings use the same edit-mode/PIN gate as website and language. Backend rejects protected contact:update, SMTP password mutations, tests and deployment repair in operations mode. Feed settings remain operational.
- Existing connection status moved to the top of both feed pages, replacing the register-status card; the three tabs and fixed supplier choices remain unchanged.
- Dedicated GET feed-url requires the existing HTTPS service token and WSET feeds.configure right, selected feed ID and category. Archived records and mismatched categories rejected. List/operation receipts still redact URLs. No URL cached in project files or sent to diagnostics. The eye loads the stored URL on demand, shows it in the input, then hides it again. Changing the URL sends it via existing feed-save with expected_revision; unrelated changes omit the secret.
- Feed inputs autosave on committed change (text when leaving field, toggles/select/mode on change), after a short debounce. Pending saves serialize; navigation flushes changes; rejected saves retain inputs and show retry/discard; no success reported for a failed write. Exit with pending changes is vetoed. Explicit discard re-reads server state. No direct new feed-fetch or publish command is sent by autosave. Existing source change fencing and scheduled worker behavior remain: changing a source URL may make the new source due for automatic retrieval. Price policy only changes on explicit toggle, with expected feed and policy revisions.
- Property Service 0.4.9. No schema change. The private runtime upgrade is pinned to exact 0.4.8 hashes with prior runtime backup, worker lock, schema checks and rollback on failed CLI probe. Existing 0.4.7 path upgrades via 0.4.8. Unknown/mixed runtimes stop. CBPM development scope only. No changes to Furniture/Rental Service, listing editors, or MAL-12.

## Install
1. Close WSET and back up the application/project and server database. Apply UPDATE to exact v1.0.329 or use FULL SOURCE.
2. In Server Manager > Databases and services, check installation chain. Pause relevant scheduled property jobs and wait for running jobs; close other WSET clients. Use explicit Property Service upgrade to 0.4.9; do not overwrite unknown runtime. Recheck API status and enable prior schedules again as appropriate.
3. Test feed address reveal and change for New and Existing, reload settings, and use manual sync if desired. Keep the actual endpoint secret.

## Verification and limits
41 targeted Node tests passed (including 35 PHP assertions with PDO double), three Chromium scripts passed against simulated IPC, upgrade archive checksum/syntax and recovery payload checks passed, inventory checked. Logs in qa-logs/v1.0.330-*.txt. Existing browser assertions updated for the intentional removal of save buttons and status card. No Windows/Electron build, full regression, real MariaDB, Alwaysdata deployment or live supplier download verified. PHP service-level rights remain the existing development-service token model; fine-grained feed.configure is enforced by WSET main IPC. Unsaved edits are kept in the active renderer, not in a persistent offline queue. The original supplier-feed failure on the user's actual server is not independently diagnosed. Unrelated earlier limitations remain.
