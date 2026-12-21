# RC6-E – Property Marking Runtime Compatibility

Baseline: WSET v1.0.240 STEP5 RC6-E REDSP; target: existing MAL-12 v1.0.75 REDSP template. This is a targeted test candidate, not FINAL.

## Root cause and changes
- `designer/core/property-marking-publication.mjs` expected the old `$items=[];$usedIds=[];` insertion point. The actual v1.0.75 catalogue has a locked revision reader and `$items=[];$recordKeys=[];$marksByFolder=[];` instead. The old adapter throws before the candidate template can be activated.
- Split the existing legacy metadata loader and marking renderer; for the RC6 locked catalogue, reuse the existing `$mark`, the already-applied visibility filter and normalized availability. Carry approved badge codes and nonexpired automatic price reduction into `wset_marking`, inside the same catalogue revision. No separate metadata read, no changes to published XML, server transactions, source identity, visibility, or rental code. Existing legacy runtime adapter remains available. Unknown runtime contracts still fail closed and the failing anchor is identified.
- Existing listing and CSS marker compilation continues unchanged. MAL-12 archive is unchanged; no version bump or reimport required for v1.0.75.
- Added `tests/property-marking-runtime-rc6e.test.mjs` with three always-run checks and an actual template-archive test enabled by `WSET_TEST_MARKING_TEMPLATE_ZIP`.

## Verification
- Actual v1.0.75 archive: all three runtime files compile idempotently, and both patched PHP files pass `php -l`.
- Targeted Node: 29 passed, 0 failed, 1 skipped (real template activation requires QuickJS). Includes actual library folder sync using the v1.0.75 template archive. The older independent template-switching-rc52 test still fails at module loading because it imports the removed `legacyRenderer` export; this known preexisting test debt was not altered.
- 35 PHP checks pass using the actual patched catalogue and real PHP transaction journal with a simulated XML parser boundary. Includes sold remains visible, exclusive and auto-reduced badges retained, Norwegian labels, expired reduction omitted, hidden remains hidden, old/new catalogue revisions and rollback.
- The full Astro build, Electron template-switch IPC commit, Windows, real XML parser and webhotel remain unverified in this environment. Node 22.16.0 below declared minimum; QuickJS production dependency unavailable. No full WSET regression rerun. No live server or user project files were changed.

Logs and the isolated PHP test harness are included under `qa-logs/step5-rc6-e-marking-runtime`. To reproduce the PHP checks, use the matching extracted MAL source, compile the runtime files using the WSET adapter and place the harness under its scripts directory (requires PHP CLI; simulated XML boundary). This test must not be run on live data.
