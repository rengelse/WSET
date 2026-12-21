# WSET v1.0.249 – Intelligent Import Queue & Automatic Price Integrity

Baseline: distributed WSET v1.0.248. MAL-12 v1.0.79, license manifest and modules unchanged.

## Queue
- Check the local source registry and existence of a usable validated snapshot before scheduling a queue lifecycle job or accessing the server. No full queue IPC or loading indicator for an empty source set. Manual file imports remain valid inputs; inactive or pending-reactivation URL sources do not.
- Empty queue calculation does not inspect the local/remote property catalogue. Overview retains its independent cached/periodic server read for the published-property count; it does not calculate a non-existent import queue or produce its register error.
- Active queue filters remain local; existing register binding, licence and stale-selection controls remain.

## Prices
- Existing feed-driven publication keeps its transactional server writer and now verifies the resulting price and, for a reduction with the option enabled, the effective reduced-price badge against a fresh server read.
- A validated snapshot survives a price-only publication error. The reason is stored in private feed metadata and displayed in the queue/overview. Existing restriction and sold-status failures retain their original failure semantics.
- A separate reconciliation uses the exact saved validated snapshot and a fresh authoritative server register, independent of daily downloading. It runs when opening/refreshing an eligible queue and from the existing minute scheduler for recorded pending changes. In server mode it verifies server activation, price policy and snapshot hash, then uses the existing authenticated PHP price batch (chunks of at most 200); it never writes server-managed XML via SFTP.
- Same-currency positive prices for confirmed managed/linked identities only. No manual overrides, stale source revisions, category changes, publication restrictions, drafts requiring review, disabled sources or new identities are automatically approved. Other supplier changes remain in the queue.
- A lost reply is checked against fresh register data before success is reported. A failed/unknown price publication is not blindly retried; explicit queue refresh permits a new verified attempt, or a subsequent validated feed cycle can recalculate against fresh server data. Automatic reduction uses the existing configured duration and effective badge expiry.
- Completed scheduled jobs notify the current project's UI; refresh does not interrupt a selected row or draft editing. Overview cache is invalidated after confirmed automatic updates or errors.

## Validation
- 121 selected Node tests passed, zero failed/skipped. Seven new tests cover empty sources, manual XML, cached price + unrelated change, failed publication, lost response, protected prices and source age, and preflight placement.
- Two Chromium tests using actual UI and mock IPC passed: empty queue without loader/full queue IPC, and local active queue filtering. Existing browser mock updated for lightweight preflight.
- Syntax, all 292 allowed program files, builder config and ZIP integrity checked.
- No Windows NSIS build, real Electron runtime, live SFTP/PHP execution or original RedSP snapshot/server metadata for N8638 available in this test. PHP price-plan implementation in MAL-12 v1.0.79 reviewed; no PHP code change required for the introduced desktop reconciliation. Live server-mode and WSET-mode tests remain required.
