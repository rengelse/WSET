# WSET v1.0.194 – Server Ownership Recovery & Universal Deployment Verification

## Change

An absent publication ownership manifest no longer automatically requires uploading the whole website. The shared module deployment service can inspect the active project's dated WSET publication backups (up to the newest 20 named archives), validate their project identity, webroot, ZIP SHA-256 and generated file manifest, and compare all managed public files and private `app`/`vendor` files against the canonical SFTP target. No arbitrary remote files are adopted. Local-only Security metadata is not required on an ordinarily managed server; the private publication manifest, if present from a manual upload, must match the backup. A verified independent Security overlay is retained via the existing policy verifier. Existing Security policy owner and target must match. Storage, database files, credentials and configuration outside the managed archive inventory are neither registered nor changed.

Verify is read-only. Deploy requires explicit user confirmation of the canonical target, backup and file count. Registration and any compatible module update occur in the same journaled transaction, with a repeated server check under the existing publication lock and final read-back of the manifest. A matching unchanged module requires only a single private manifest upload. Existing foreign or corrupt manifests and unverified/mismatching files are rejected. A matching incomplete manifest without module receipts can be completed; a conflict is rejected. Previously approved Analytics release trust applies when validating the backup. The shared private module-provisioning flow uses the same recovery and transaction mechanism, while retaining its existing requirement for a current verified export. Security and Analytics retain their dedicated install/repair functions. No module or template updates are required.

Managed website and Analytics publication must contain the ownership manifest row and verify the exact bytes, owner and webroot before commit. Failed commit/rollback is reported as failed, rather than a successful publication. The earlier direct module installation flow without recovery options retains its fail-closed behavior.

## Verification

- 36/36 module deployment tests passed (including 12 new v194 tests, actual signed SEO 1.1.0, signed SDK Assistant, three backup layouts, no-write verification, registration-only, simultaneous update/registration, corrupt or foreign backup, missing backup, cancellation, tampered server, rollback, partial manifest, shared private provisioning, Security policy overlay and final commit read-back failure).
- 71/71 selected regression and packaging tests passed, covering server manager/publication, transaction recovery, Analytics automation, private provisioning, SEO, application packaging.
- Actual WSET settings rendered in Chromium with mocked IPC: recovery preview and successful registration messages, Smart Assistant and generic module placement.
- Actual MAL-12 v1.0.64 + signed Analytics 1.5.7, Security 1.8.0 and SEO 1.1.0 generated and checked offline (test-only map rendering placeholders). A simulated managed server with no ownership manifest was recovered against a project-bound backup. 312 managed files verified; exactly one manifest upload; subsequent actual SEO verification passed.
- Local tests used Node 22.16.0; the original package engine requirement remains >=22.23.4. No Windows installer build or real SFTP transfer was performed. The user's actual Smart Assistant package and other unavailable module packages were not tested individually. The exact reason for the missing manifest on the user's live server remains unconfirmed. Recovery needs a retained local project-bound publication backup whose managed files match the server; it deliberately rejects unknown files rather than synthesizing ownership from the live directory. Full file verification can take time on larger sites. A manually changed site or an unmatched backup can require reconciliation or managed publication. An exact content match with a local project backup and user-confirmed configured profile establishes the recovery basis, not independent proof of legal ownership.

## User workflow

1. Install/build WSET 1.0.194 as usual (`npm run dist`). Retain the original project and its `Backup` folder; do not generate or publish a new site just for this test.
2. Connect to the existing site's SFTP profile. Under Settings > Smart Assistant click Verify server installation.
3. If the backup matches and WSET offers registration, click Install / repair module and confirm the target and backup. If the module is unchanged, only `/home/cbpms/.wset-publication-ownership.json` (example account) is written.
4. If verification refuses, read the exact mismatch message. Do not create the manifest manually or remove the ownership/security safeguards.

No original source paths removed. No change to module packages or templates. Full source archive; test logs under `qa-logs/v1.0.194`.
