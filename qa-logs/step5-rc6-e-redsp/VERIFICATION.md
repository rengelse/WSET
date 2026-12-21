# RC6-E – REDSP daily synchronization and sales-only catalogue

Test candidate, not FINAL. Product scope remains frozen. No live server data modified.

## Changes
- Automatic local and server-mode URL feeds normalized to 1,440 minutes. Persisted last/attempt timestamp is respected. Manual fetch remains available. Workspace uses existing verified register snapshot rather than forced refresh on navigation.
- REDSP missing sale: same verified source and previous complete scoped snapshot required for automatic SOLD transition. Keep visibility and badges; retain physical XML. First snapshot or uncertain identity remains for review. Reappearing sale remains for review. Existing old hidden/restricted properties are not automatically unhidden.
- Sales queue excludes rental rows. A rental row with the same ID does not trigger automatic missing/SOLD or restriction on the existing sale. Category changes are for review, not automatic restriction. No separate rental catalogue files modified.
- Portal/social flags alone do not prohibit own website; explicit website and other unresolved applicable restrictions remain guarded. Existing legacy restriction flags preserved.
- WSET register distinguishes visible, hidden and publication restricted records; counts are individual sales records, not grouped website cards.

## Verification
- 123/123 targeted WSET Node tests passed, including three new regression tests for 24h, missing REDSP sale, rental separation and portal/website restriction distinction.
- MAL Node: 215 passed, 0 failed, 2 skipped.
- Four changed PHP files lint clean. Existing PHP catalogue transaction, recovery and prepared commit scripts exit 0 with simulated XML boundary.
- Full WSET regression command timed out; partial log only, no complete test result and no new-regression claim. Baseline RC6-E Cleanup: 1053 passed, 90 failed, 260 skipped.
- PHP DOM, XMLReader, curl missing; real XML integration and actual hosted cron/manual operation not verified. Node 22.16.0 below project minimum. Windows/Electron UI and live webhotel integration pending.
- Existing supplied 16 records: seven visible, six hidden, three explicitly restricted. No repair applied to server; underlying historic flags need provider evidence.
- Legacy feed configurations and cross-machine scheduling not fully integration tested. This is not release approval. Numeric package/template version unchanged; use controlled test library replacement if needed.
