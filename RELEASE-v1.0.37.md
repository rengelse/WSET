# WSET v1.0.37 – Hybrid Module Architecture

## Improvements
- Introduced a host-registered hybrid module contract with separate application, public website and private website payloads.
- Added support for importing the actual Website Analytics v1.0.1 module ZIP into the existing module library.
- Added explicit independent global hybrid version selection, archival, restoration and recycling.
- Added scoped SQL-file acceptance for registered hybrid packages without broadening editable-project ZIP permissions.
- Added verified data-only payload resolution and kept imported runtime code inert.
- Added defensive publication checks for unapproved hybrid payloads and reserved persistent analytics storage.
- Preserved existing Smart Assistant, Translation Engine, templates and Publish/Backup workflow.

## Scope
Foundation only. Analytics activation, collector injection, runtime execution, credentials, HTTPS synchronization, dashboard and production server integration are intentionally gated until the next integration phase. No analytics collection occurs in this release. The currently registered profile requires Analytics v1.0.1's inventory; the earlier 1.0.0 MySQL-only package is not supported. New hybrid profiles require a host registration; no arbitrary runtime plugins are authorized. Manual FTP is unchanged. SHA-256 receipts are not publisher signatures.

## Quality assurance
See the attached regression, targeted core, and browser test logs. The Chromium harness uses the actual module UI and module core with simulated IPC. Windows/Electron packaging and real hosting/PHP PDO acceptance remain outstanding.

### Local verification results
- Full Node suite: 450 tests, 434 passed, 0 failed, 16 skipped (all ten template ZIPs plus the three actual module ZIPs supplied).
- Final focused suite after the last small contract/preflight refinements: 27 passed, 0 failed, 0 skipped, including eight new hybrid tests.
- Chromium module library: passed with actual module imports and selection/clear through the core, using simulated IPC; equal card sizes at four widths.
- Source checks: 139 JavaScript files in the installation manifest, 169 manifest entries, package and statusbar version 1.0.37.
- Node available in the test environment is 22.16.0, below the declared production minimum 22.23.4; no Windows installer or actual Electron/PHP deployment acceptance was performed. The full suite started before final minor guard refinements; final focused suite was rerun.
