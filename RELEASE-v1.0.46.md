# WSET v1.0.46 – Analytics Server Automation

Scope: managed website publication, private Analytics configuration and authenticated verification. No template changes and no Analytics v1.3.0 module changes. Existing cookie/video changes remain.

## Workflow
1. Import/select approved Website Analytics v1.3.0 under Modules, enable it for the project, and save. Set the HTTPS domain in project information or Analytics settings; the first managed publication asks to approve a new domain and creates the encrypted local read key if needed.
2. Generate the website, connect the site's SFTP/FTPS profile, select the account root (parent of www/public/public_html), and use managed website publication. The private config is staged separately from exported ZIPs and transferred to storage/analytics/config.php. Missing folders are created by the existing checked publication transaction.
3. After a successful publication WSET requests the authenticated report endpoint for each enabled scope. The existing Analytics PHP runtime initializes SQLite securely on first connection. Status is persisted locally, and may be checked again in Analytics settings. A verification failure does not roll back an already committed website publication; correct the server issue and verify or republish. Re-publishing repairs missing managed files, subject to ownership and compatibility checks.
4. Statistics reads remain HTTPS + Bearer key, not FTP. Existing stats workspace and local cache remain unchanged. External/manual publishing still requires separate private config management (advanced settings). Plain FTP is deliberately not permitted for managed Analytics configuration transfer.

## Data protection
- Existing literal PHP config is parsed without execution; only enabled, pages and supported scope flags are updated. Domain, site ID, read key hash, DB settings and retention remain unchanged. An unknown/complex config, mismatched identity/key, unsafe path or existing SQLite history without config stops publication rather than replacing it.
- The publication transaction checks expected config hash and stages/backs up/rolls back files. Private storage is not included in the ownership deletion manifest; SQLite and identity files are not uploaded or removed. Deactivation sets enabled=false before removal of managed public code. DB settings and existing history are retained.
- No public install endpoint, no new embedded PHP, no new module approval hashes. SQLite requires PHP PDO SQLite and writable private storage. MySQL/MariaDB requires a preconfigured database and valid credentials/schema; it is not automatically provisioned.
- Universal Smart Assistant test-runtime exports are still blocked from managed publication by existing safety checks. Use a production-compatible export; this release does not change that restriction or renderer compatibility.

## Verification
64 targeted/regression tests: 62 passed, zero failed, two skipped (missing Smart Assistant archive and a legacy analytics fixture environment variable). Includes actual v1.3.0 module import and offline website generation, mock filesystem transport transaction and simulated HTTPS reports. Post-hardening focused re-run: 11 passed. PHP syntax lint: 10 module PHP files passed. No actual webhost or Windows Electron installation tested; local PHP lacks PDO SQLite, so real server database initialization remains to be verified. No credentials or live statistics in the source package.
