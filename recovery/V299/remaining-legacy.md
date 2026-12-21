# Remaining dependencies — open items for consolidation and acceptance

This is not a deletion list. Existing archived projects must not be destroyed.

| Area | Evidence / next action |
|---|---|
| Legacy credential vault | designer/main.cjs still calls property-url-feeds.mjs listUrlSources / vaultFeedPassword in the credential vault. Requires a deliberate migration/retirement policy for stored supplier credentials; do not silently discard them. |
| Shared publishing filters | designer/main.cjs uses isolatePropertyPublicationRows from property-server-register.mjs to protect publication scope. Separate the shared filter from old register implementation before deleting the latter. |
| Server manager internals | Old low-level routines remain in shared server-manager code and modules. Trace website/furniture/rental publication, backups, and old tests before physical deletion. |
| UI residue | property-manager.js still has sourcesPanel, ownImportPanel, refreshOwnImports (empty), old queue/session helpers and unreachable compatibility branches; remove verified redundant paths and validate native selection, queue, and standalone workflows. |
| Project/archive model | Old fields, import/export, recovery and XML compatibility code remain. Inventory actual reads/writes and isolate migration-only data before removing them. |
| Legacy XML modules | property-store, property-owned-feed, property-url-feeds, property-sync and other earlier modules require dependency-by-dependency classification; XML is still a valid supplier import/partner export format. |
| Test contracts | Remaining historic tests may expect removed IPC/modules. Review rather than suppress failures; preserve still-relevant security and data-integrity tests. One removed combined language test included old local and remote checks; assess whether an equivalent still-needed local validation test should be restored. |
| Production | Development-only binding, private service installation, full live acceptance remain open. No change to CB1 in this release. |

Audit F06/F07: partially corrected, not closed. F08: open. F14/F15/F16: open. F13 source inventory defect corrected, full acceptance pending. Other prior findings retain their previous verification status.
