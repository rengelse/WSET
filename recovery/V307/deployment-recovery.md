# WSET v1.0.307 – Property Service Deployment & Installation Recovery

Status: CBPM development recovery candidate. Not production-approved, not a CB1 installer.

## Confirmed problem
v1.0.298–306 exported the public API gateway, but `preflightPropertyGateway` required the separately installed private service and refused to install it. A deleted `/home/cbpms/app/property-service/` therefore changed a 404 into a 503. This release repairs that case through WSET's managed/direct website publication, not by manual FTP or a separate competing deployment mechanism.

## Deployment
1. Back up the existing webhotel and database. Do not delete storage or database tables. Verify that `/home/cbpms/storage/property-service/config.json` still exists and that the existing CBPM development MariaDB schema is present. Never share the content of the config file.
2. Install WSET v1.0.307. Keep MAL-12 v1.0.96. Generate the website again to get gateway v2; old generated exports must not be reused.
3. Connect through WSET Server Manager using the verified CBPM SFTP profile (account `/home/cbpms`, webroot `www`, user `cbpms`, Alwaysdata host, verified SSH fingerprint). Use a project administrator account with Server Manager access. Start ordinary direct website publication and review the explicit development-recovery confirmation. Pause the worker/cron and normal visitor traffic during activation, but permit the health endpoint to answer HTTPS.
4. WSET adds the missing private runtime files outside www to the same staged, SHA-256-verified publication transaction. It neither downloads config.json nor replaces it, and it does not create users, tokens, database tables, or run migrations. Existing identical files in a partial service are preserved; unknown/different files abort recovery. Complete services are left untouched (no automatic upgrade). Known gateway v1 and earlier simple bootstraps may be replaced; unknown gateways are preserved.
5. Before committing a recovery transaction, WSET checks every runtime checksum, runs a private read-only PHP CLI schema/project-binding check (including parity and performance schema) and requests the known CBPM HTTPS health endpoint without a token. The expected response is 401 / AUTH_REQUIRED. A failed check rolls back the staged publication. As with previous transactions, a broken transport may require journal recovery. The CLI check verifies database access from CLI, not CGI database access; 401 verifies HTTPS bootstrap and auth boundary, not a valid token or full authenticated API.
6. After the job has completed successfully, reconnect in WSET using the existing Property Service URL `https://cbpms.alwaysdata.net/api/property-v2/index.php` and the original token. Authenticated health verifies the real web runtime and database. Verify both New and Existing, then confirm the existing Alwaysdata cron points at `/home/cbpms/app/property-service/worker.php` before enabling feed jobs. WSET restores worker.php but does not create/change Alwaysdata cron jobs.

## Explicit blockers / scope
- Missing or unsafe `storage/property-service/config.json`: abort without uploads, diagnostic CONFIG_UNAVAILABLE. Restore the original protected config from backup; if there is no backup, separate credential-based recovery is required. WSET cannot invent DB credentials, the project binding, or a token. No schema initialization or DB recovery in this release.
- v0.4.5 source is marked DEVELOPMENT-PREFLIGHT, not an approved installation release. All 23 selected original runtime files (22 PHP + schema.sql) are copied unmodified and individually matched against the supplied source manifest. A new WSET-only CLI probe is added. No development verification scripts, test fixtures, config.json, api-token.txt or customer data are bundled. Recovery is opt-in and restricted to the existing CBPM development target; no general automatic installation/upgrade or CB1 migration is authorized. Source remains subject to live verification.
- Normal website ZIPs remain separate from the private service: the recovery payload lives in WSET, and is inserted only by managed publication. Manual ZIP extraction or FTP copying does not recover the private service. No private runtime belongs in www.
- Other targets with missing runtime must use a separately approved installation; no database configuration portability change.
- New gateway logs safe class/code/basename/line and distinguishes SERVICE_NOT_INSTALLED from SERVICE_BOOT_FAILED. Existing runtime returns CONFIG_UNAVAILABLE / CONFIG_INVALID etc.; WSET presents specific guidance. No secrets in public diagnostics.
- Full v1.0.306 regression still had 42 failures/272 skips. This release runs a focused test set, not the full suite. No production acceptance claim.

## Verification
- Node v22.16.0 (below the declared v22.23.4 minimum); 104/104 targeted tests across 12 files, 0 fails/0 skips. Actual MAL-12 v1.0.96 files and ZIP, actual original Property Service v0.4.5 fixture. Includes simulated managed transfer and rollback on database or HTTPS failure, exact partial repair, missing config, unknown files, permission denial and repeated publication preserving existing service.
- PHP CLI v8.4.24: 23 PHP files lint clean; 3/3 original service PHP unit files exit 0. Actual bundled PHP gateway distinguishes 503 missing service/config/boot error and 401 with syntactically valid config; no DB calls for unauthorized requests. Local PHP has no pdo_mysql extension: no live database verification.
- App source inventory and active test manifest pass (286 Node test files registered). Source package checksums and FULL/UPDATE equivalence verified separately.
- No live SSH/Alwaysdata, MariaDB, Windows/Electron or complete Astro build tested here. No server files changed by producing this release.

See `targeted-final.log`, `php-lint.log`, `php-units.log`, `inventory.log`. `targeted.log` is preliminary, with a case-sensitive test expectation fixed in the final run.
