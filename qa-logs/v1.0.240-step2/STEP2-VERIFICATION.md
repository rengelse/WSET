# WSET v1.0.240 & MAL-12 v1.0.74 — STEP2 RC

Status: release candidate; not approved for production. Built from the uploaded STEP1 RC source packages. Versions and template ID unchanged. No new rights or redesign; Step 3 excluded.

## Implemented
- Existing authenticated Server / FTP profile and account lock reused. Mapped private import paths protected in SFTP/FTPS publication, including disabled sources that remain in server mode. PHP ordinary import has the same guard.
- Explicit register repair may update the four configured targets without publishing the website when the installed mapping-aware runtime is verified by the existing website ownership manifest, the operator has existing server.manage and feed configuration rights, and old/new affected folders are empty. Empty known image subfolder is allowed. Directory creation and config file transfer use verified publication transaction; mapping checked before and after activation. No data migration, takeover, or auto changes to existing mappings. Missing/mismatched ownership manifest, old runtime, populated targets, or conflicts require separate resolution. Existing independent register access remains supported for unchanged mappings.
- Server approval of new selected properties uses one `url-feed-approve-batch` request, per-item validation, one PHP repository commit for valid rows. Source snapshot read once per source on server. No individual-write fallback for older servers; refresh authoritative state on uncertain request result. Existing mixed review actions (price, facts, linking, visibility) are not grouped into this transaction. A 2 MiB request bound is retained.
- PHP grouped file activation: private verified originals/absence, before/after hashes, temp file and rename, verified rollback, conflict detection, recovery marker that prevents further PHP and WSET publication. Backup retention: 30 completed groups; uncertain groups retained. Legacy cron XML activation uses same helper. Compensating rollback is not an instantaneous multi-file atomic switch; public readers may see interim states. PHP crash or failed rollback requires manual recovery from private journal/backup; no new recovery UI. Existing HTTPS admin token/install remains a one-time requirement; no new server or credentials workflow.

## Executed tests
- WSET targeted Node tests: 171 passed, 0 failed (7 suites/files, including new bulk request, mapping and recovery cases using simulated SFTP and mocked HTTPS API).
- MAL-12 targeted Node tests: 19 passed, 0 failed.
- PHP actual file transaction tests: 12 checks passed, including commit, original backup hashes, injected failure after writing 3 files, byte and permission rollback, conflict marker, write blocking and symlink rejection.
- PHP source syntax: 28 PHP files under server/public passed; both new CLI test scripts also passed syntax checks. Step 1 policy: 10 checks passed.
- Actual PHP bulk DOM/XMLReader test: exit 77, SKIPPED; not a pass. Step 1 DOM parity vectors also remain unverified. Environment lacks DOM, XMLReader and curl. PHP 8.4 CLI and Node 22 used. No live host, authenticated end-to-end HTTPS/SFTP, actual Windows installer, visual or production test.
- WSET broad: 951 passed, 93 failed, 258 skipped (1302 total); STEP1 948/93/258. MAL broad: 209 passed, 1 failed, 2 skipped (212 total); unchanged from STEP1. Failure names compared with STEP1; see logs. Existing failures remain unresolved.
- MAL source contract and actual WSET template archive validation passed (property.mediterranean-essence / 1.0.74). Template entry set preserved (340 entries).

## Validation commands
WSET source root: `node --test tests/unified-property-approval-v239.test.mjs tests/safe-publication-v1.test.mjs tests/server-publication-rc42.test.mjs tests/property-register-reconnection-v232.test.mjs tests/xml-engine-step1-v240.test.mjs tests/property-url-feeds-v1.0.201.test.mjs tests/universal-property-feed-v234.test.mjs`

MAL full source root, with PHP 8.3+ and DOM/XMLReader/curl installed:
```
php scripts/test-publication-step2-v74.php
php scripts/test-bulk-approval-step2-v74.php
php scripts/test-xml-step1-v74.php
```
The last two must pass before final approval; repeat on isolated test site including real SFTP/HTTPS direct publish, credential bootstrap, mapped folders, rollback/recovery, and regressions. Keep production unchanged. Do not start Step 3 in this delivery.

Failure-name delta w: new 0, no longer failing 0.

Failure-name delta m: new 0, no longer failing 0.
