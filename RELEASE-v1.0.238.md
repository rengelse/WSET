# WSET v1.0.238 – Complete Project Portability & Bulk Property Approval

## Project packages
Existing project export now includes a whitelisted portable configuration record (dashboard/domain, non-secret FTP/SFTP profile metadata, Analytics recovery hint), selected private URL-feed configuration/history, original snapshots and review decisions. The website content, media and project files use the existing project exporter. Local project identity is regenerated on import; no publication ownership is granted. Profiles are seeded into a new scoped store, without trusting old host fingerprints. Feed connection URLs and credentials are deliberately omitted (URLs can carry tokens); reconnect using the original provider URL. Analytics recovery is required before configuring or publishing over an imported existing installation. No automatic key rotation. Secrets in arbitrary user-authored content or raw supplier snapshots are not scrubbed; distribute project packages only to authorized recipients. Export scope continues to respect existing server/module permissions. No new entitlements.

Project distribution streams signed chunks to an exclusive temporary file, verifies SHA-256 and assignment, and removes partial downloads on failure. WSET project file delivery supports the existing 2 GiB portable archive ceiling. The legacy in-memory API remains limited to 64 MiB. License & Product Manager 1.9.0 and Universal License Server 1.0.4 still enforce 64 MiB; those products need independent updates before large projects can travel through the entire chain. They are not modified by this release.

## Bulk approval
Existing checkboxes allow selection across pages, select-all-filtered and one confirmation for an approval batch. Local approvals validate and write once per source/category. Ambiguous duplicates, changed drafts, restricted or stale records must be resolved separately; individual results are reported. Server mode uses the existing PHP single-approval endpoint in sequence under one confirmation (not a native atomic server batch); local mirror warnings remain possible. Existing XML publication workflow is unchanged. No new template version required.

## Verification
- Regression: 79 passed, 0 failed, 5 skipped (including the opt-in large test in that run).
- Large test run: 10 passed, 0 failed, 0 skipped, actual ZIP 1,111,518,936 bytes, peak process RSS 111 MiB; local export/import only.
- Actual LPM 1.9.0 metadata reader, ULS 1.0.4 authenticated import/commit and exact stored ZIP comparison, then WSET reimport of stored bytes with logo/domain/review verification. This is a test project, not the user's live project; not a full authenticated desktop-to-desktop distribution test.
- Signed download chunk simulation verifies digest, no overwrite and cleanup after corruption.
- Chromium actual import-queue renderer with mocked IPC: pass.
- Electron Builder config and approved source inventory: pass. Full Windows installer, live webhotel and actual server-mode mass approval not run.

Remaining: secure cross-device credential transfer is not implemented; imported credentials need reconnect/re-entry; not every optional module/external setting has been individually round-tripped. Native PHP bulk API and end-to-end large package distribution remain open. All test logs are in qa-logs/v1.0.238.
