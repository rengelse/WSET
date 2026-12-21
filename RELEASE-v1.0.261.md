# WSET v1.0.261 – Acquisition Mode Restoration

Basis: v1.0.260; paired PHP engine MAL-12 v1.0.88.

- Restore all three selectable acquisition cards in their existing layout. Keep existing `mode: server` for publication authority; introduce independent `acquisitionMode: manual | local | server`.
- Manual: explicit URL fetch or an XML file selected for the configured source. Local automatic: WSET scheduler while the project is open; the server's due/paused state controls processing. Server automatic: existing cron. No two acquisition schedulers run for the same configured mode.
- WSET-acquired XML is validated and transferred in bounded 384 KiB raw chunks, with an authenticated source-bound upload token and SHA-256 check. PHP validates the complete snapshot and uses the existing feed processing and register transaction. The old direct file publication remains prohibited. New listings still require approval.
- Local test/validation remains read-only and independent of the webhotel. Actual synchronization and publication require the server register.
- Existing source IDs, URLs, credentials, category, publication restrictions, own resale listing path, CSS, other UI layout and program manifest remain unchanged. Manual file action is available for the selected manual supplier; the supplier must already have a registered connection. Settings changes are saved to the server. Existing v260 sources without acquisitionMode default to server; legacy non-server modes not already migrated retain their acquisition choice.
- Install WSET and the matching cumulative PHP patch. No cron reconfiguration or register reset. Full template included for the template library; no public site redesign.

## Verification
- 77 targeted Node tests passed (74 in regression suite, 3 in unified suite). The actual RedSP test file was read; 500 entries, 431 selectable, 69 restrictions. Transport for WSET publication tests is mocked.
- Browser test passed: all three cards clickable, persist selected method, manual file button only in manual mode; local Test/Validate remains separate. Mock IPC, not Windows Electron.
- 11 PHP tests passed, 2 skipped (missing DOM/XMLReader). Actual PHP staging received the complete test feed and matched SHA-256, rejected incomplete transfers, wrong token/offset and changed source mode. PHP state/cron scheduling verified independently. Full XML import and final catalogue transaction not executed because extensions are absent. No live supplier/webhotel or Windows build verified.
- The v259 test fixture was updated to include the new independent acquisition field and assert that legacy methods are preserved. The v260 browser assertion expecting disabled cards is superseded by the explicitly requested reactivation. Existing restrictions and publish tests retained.
