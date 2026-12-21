# WSET v1.0.22 – Safe Build & Publication

Phase 5 of the WSET stabilisation plan, based on v1.0.21.

## Changes

- Direct website and property-file publication now stages the files outside the webroot, verifies their SHA-256 digests, then activates the verified files in the existing deployment order. Existing files are retained in the private transaction directory until commit. Handled activation failures trigger compensating rollback.
- A remote account-level publication lock and local recovery journal protect cooperating WSET sessions. A failed or disconnected rollback retains the server backup and journal, identifies the recovery paths, and blocks another direct publication while the lock remains.
- A private project-bound ownership manifest tracks successfully deployed public/application/vendor files. Obsolete files from the preceding WSET-managed publication are removed only after explicit confirmation and verification of their previous hash. Unmanaged files and server configuration/storage are not removed automatically. An unexpected stale-file change blocks the job rather than deleting external content.
- Existing FTP/SFTP/FTPS profile security and transfer tools remain available. The transaction applies to direct publication through WSET, not arbitrary manual file transfers or the separate PHP property API.
- Build approval is explicit even when Astro is already installed, and is bound to the source/module content fingerprint. Build package scripts, lifecycle hooks, dependency specifications and lockfile artifact locations are validated. The child-process environment is restricted and npm lifecycle hooks are disabled. A valid lockfile selects `npm ci` for local dependency installation; unlocked projects still use `npm install` with an explicit trust warning.
- Previous build outputs are moved aside before building so an incomplete build cannot succeed by reusing old ZIPs. Previous ZIPs and output sidecars are restored on handled failures. Output paths and file types are checked. Public and private archives remain separate.
- No changes to the ten distributed website templates or Smart Assistant v2.0.0; no global redesign.

## Audit disposition

- 016: staged, hash-verified publication and compensating rollback implemented; production transport and hosting acceptance pending.
- 017: manifest-controlled stale-file removal implemented; first-generation legacy files require manual review.
- 019: explicit build trust, package checks, lifecycle restrictions and environment filtering implemented. This is not an OS sandbox and does not establish trust in arbitrary template code or preinstalled node_modules.
- 020: lockfile validation and npm ci selection implemented. A verified WSET core lockfile and template lockfiles are still missing. An offline lockfile generation attempt failed with ENOTCACHED for basic-ftp; do not fabricate lockfiles. Reproducible dependency resolution and vulnerability assessment are pending.
- 022 (carry-over): the current PHP parser rejects empty XML snapshots; local support is retained but publication remains blocked. The installed PHP environment lacks XMLReader and DOM, so a server contract migration and end-to-end verification remain pending. Do not relax the safeguards in this build. Unknown offer types remain blocked at WSET import/export; existing remote PHP runtime classification has not been migrated.

## Acceptance limitations

- The staged publication is not a single atomic webroot switch. Place the site in maintenance mode and pause cron/other writers before activation. Hosting-specific rename semantics, cross-filesystem behavior, dotfile visibility, permissions and real FTP/SFTP/FTPS connections are not verified by the local filesystem transport.
- Recovery after network failure or force-termination may require manual action. The recovery guide is `PUBLICATION-RECOVERY-v1.md`. The lock only coordinates cooperating WSET publishers, not external programs, manual FTP or cron. No automatic recovery wizard is implemented.
- Real Astro build, native Sharp, Windows/Electron installer and actual PHP/MySQL/REDsp/cron/SMTP remain to be accepted on a representative host. The ten template export checks use the real source and offline render/staging scripts with a placeholder Astro CLI and MapLibre, not the actual Astro build or real hosting.
- Node 22.16.0 in the test environment is older than the declared minimum 22.23.4. No external package download or vulnerability assessment was performed.
- No root package-lock.json was added; retain `npm install` as the existing WSET build command until a real dependency tree can be locked and tested.

## Local quality assurance

- Final full regression: 365 tests, 349 passed, 0 failed, 16 skipped.
- 13/13 new targeted tests passed (19/19 including six existing direct publication tests).
- 123/123 JavaScript runtime files passed syntax checks.
- All ten actual template archives passed offline two-ZIP export, byte-exact public-file delivery via filesystem-simulated transport, preservation of server config/supplier data, and category XML/status update checks.
- See the included QA logs for evidence and the limitations above.

Build WSET on Windows with the supported Node version:

```powershell
npm install
npm run dist
```

GitHub tag: `v1.0.22`
