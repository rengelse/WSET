# WSET v1.0.169 – Template Update & Project Registry Integrity

Baseline: WSET v1.0.168. No website template, module package, server runtime or database changes.

## Corrections
- Both template-switch IPC operations now retain the same verified Analytics release scope used by normal publication. Signed releases are not accepted outside their approved scope; publisher and version-content checks are unchanged.
- Resolve active Assistant, Analytics, Security and universal payloads before candidate preview, and resolve them again at commit preflight, before copying the isolated build folder or running npm. Pass those resolved payloads through the normal website generator. Genuine missing/revoked approvals still block the transaction. Existing transactional checks and rollback remain intact.
- Unified project registry groups candidates by case-insensitive project ID and chooses the uniquely registered existing root rather than directory order. A duplicate can no longer block opening that registered root; registering the copy remains blocked. If no registered original can be identified, do not arbitrarily register one: move the other copies out of Projects/Archive and refresh. Existing registered paths are the authority; WSET cannot infer which physical folder was originally copied if earlier registry data already selected the wrong one.
- Deletion and archival/restoration remain blocked while conflicting IDs exist. No automatic re-keying of unified project copies. No modification to project data, analytics identity or credentials.
- furnitureCatalog, editorPageGroups and websiteAnalytics are known project data and classified as preserve, while genuinely unknown fields remain review items. Renderer validation and actual module checks remain in place.

## Verification
- Targeted regression: 55 passed, 0 failed, 3 skipped (58 tests). Actual signed Analytics v1.5.5 module, actual MAL-12 v1.0.61 property runtime source, mocked Electron IPC dispatcher and minimal generated HTML used in new regression tests; old scope error reproduced and corrected. Local transaction copy/activation, revocation before build, and project ID collision cases verified. Separate deletion suite with actual MAL-12 archive: 6 passed, 0 failed, 0 skipped (includes 5 tests already in targeted suite; one previously skipped test now passed).
- Legacy template-compatibility-rc51 suite fails at import because legacyRenderer export is absent; reproduced on unchanged v1.0.168. No full test suite run. Two real CBPM export-pair tests lack fixtures. Windows/Electron, production QuickJS and npm/Astro end-to-end build not executed; no production server contacted.
- Program source allowlist and modified JS syntax verified. Archive includes test logs.

## Update
Replace WSET program source with this complete version using your normal installation/build procedure, keeping the workspace and module library intact. Open the existing project, run a new template update check, and update MAL-12 1.0.60 to 1.0.61 with Analytics v1.5.5 active. A genuinely unapproved module must still be approved through normal WSET module management. No new module import or server deployment is required merely to install WSET 1.0.169. Publishing the updated website remains a separate explicit action.
