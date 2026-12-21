# WSET v1.0.259 – Unified Property Publication & Server Authority

Basis: WSET v1.0.258, MAL-12 v1.0.86. Requires MAL-12 v1.0.87 for supplier operations.

- All registered supplier URL sources are server-managed. Old local/manual modes migrate without new IDs, credential changes or deletion of snapshots/history. Disabled sources stay disabled. Old manually imported XML stays archived; no direct supplier-file publication or local scheduler.
- RedSP/HabiHub New, MediaElx Existing. Manual approval remains separate from source ownership. Existing custom/legacy source configurations are retained; no automatic category reassignment.
- Server status and validated snapshot are checked before supplier publication; only supplier API operations publish or change supplier data. No fallback to generic XML upload. Unknown transaction outcome remains blocked from blind retry.
- Own prepared advertisements publish through the existing guarded register commit in Existing; direct New own-ad publication is blocked. Legacy published New own records remain accessible in the register. No archived supplier XML is included in own-ad publication.
- Pause/resume is independent of source enablement and preserves validated data and ownership. Explicit synchronisation is still possible when paused. Prices are handled by server; RedSP restrictions unchanged.
- Older uninstalled or explicitly disabled server sources must be installed/activated by the operator; no automatic activation or configuration overwrite. Cron command, credentials and storage remain unchanged.

## Verification
115 passed, 0 failed, 1 skipped in 13 targeted WSET test files (including actual supplied RedSP XML with mock server transport, 500 parsed / 431 eligible / 69 restricted / 5 approval batches). Two old static assertions were revised to enforce removal of legacy local scheduler and direct own New publication. MAL-12: 232 passed, 0 failed, 5 skipped across scripts/*.test.mjs. Real PHP pause/resume and cron scheduling tested. Full PHP XML transaction, live provider/hosting integration and Windows build not verified; environment lacks DOM, XMLReader and cURL. This is a test release, not certified production deployment. User feed and credentials are not included in release archives.
