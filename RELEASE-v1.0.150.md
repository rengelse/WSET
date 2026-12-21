# WSET v1.0.150 – Analytics Access Recovery & Data Preservation

This release is based exclusively on WSET v1.0.149 Independent Security Provisioning & Asset Ownership, not the withdrawn earlier v1.0.150–155 series. Website Analytics v1.5.1, other modules and website templates are unchanged. No new runtime/dependencies.

## Recover access after PC failure

1. Install WSET, restore your original project if available, and import and approve the original Website Analytics v1.5.1 module. Activate Analytics in the project.
2. Establish the existing web hotel's authenticated SFTP (verified host fingerprint) or FTPS connection under Server / FTP.
3. Open Settings > Website Analytics > Servertilkobling. Select the exact HTTPS origin, server profile, account folder and public web root. Click **Koble til eksisterende Analytics** (not Install).
4. Confirm the existing installation identity in the dialog. The server must already have the private managed config.php and matching storage-identity.json, and an existing database. The public report API must be reachable and properly protected. The transfer server must support replacing an existing file via rename without deleting the destination first.
5. The client stores an encrypted pending read credential before changing the remote configuration. It verifies that the report API rejects unauthorized requests, checks the private identity again, replaces only the read-key hash if necessary, and verifies authenticated reports for the server's configured scopes. Failure triggers rollback of the private config. Existing report identity, database configuration, collection settings and published site files are preserved. No database file is transferred or modified by the recovery client. Normal PHP report runtime behavior remains unchanged.
6. If the original project is lost, a different local project can be linked to the existing server identity for reporting. This is report-only access, not ownership transfer; restore the original project before republishing or repairing the installation. The recovered server's enabled report scopes are used in the replacement project's dashboard. A local catalogue from a different project is not used to enrich those reports.

## Limits and security

- Rotating a read key revokes the old key, including other PCs. Repeating recovery with a matching local or pending key does not require another remote change. Some existing signed consent/analytics contexts may become invalid until renewed; past records are unaffected.
- Ordinary verified failure is rolled back. An abrupt power loss, server failure during rollback or unexpected remote changes may leave a remote transaction lock and private recovery journal/backup for manual administrator review. Do not remove a lock blindly. Recovery refuses unsupported server operations and does not recreate missing identity/database files.
- Data retention is unchanged. Recovery does not replace server backups, restore deleted data, or recover lost server credentials. Protect server credentials and maintain independent, tested database backups.
- Real Windows/Electron safeStorage, production SFTP/FTPS server rename semantics, live PHP reporting and actual MySQL database were not tested. A real web-host acceptance test is required before operational reliance. No Windows installer was built here.

## QA

Node v22.16.0 in Linux. The original package specifies Node >=22.23.4 for its build; that requirement is unchanged. Tests use the original Analytics v1.5.1 SQLite schema and a real seeded SQLite DB; transport and HTTPS report API are simulated, and local test encryption uses AES-GCM rather than Windows safeStorage. MySQL configuration identity is simulated. Recovery tests: 11 passed, 0 failed. Selected regression run including recovery: 117 tests, 108 passed, 1 failed, 8 skipped. The one failure is a missing original MAL-12 v1.0.56 fixture, reproduced in unmodified v1.0.149. Eight skips are historical/actual module or website export fixtures not available. No failure attributable to the changes was identified in this run. Full regression suite not run.

Run `npm run test:analytics-recovery` with `WSET_TEST_ANALYTICS_CANDIDATE_ZIP` set to the original v1.5.1 MODULE.zip to use the actual schema. Logs in qa-logs. No production data or credentials used.
