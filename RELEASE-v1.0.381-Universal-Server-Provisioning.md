# WSET v1.0.381 – Universal Server Provisioning & Project Isolation
Release candidate. Starts from v1.0.380, not a new architecture.
 
## Included
- Existing Server Manager connection and database forms now drive Property Service 0.4.17, Furniture Service 1.2.3 and Rental Service 1.2.3.
- Verified SFTP pin, canonical account directory and public webroot (www, public, public_html); account must be distinct for each independent installation. Database host, port, name, username and HTTPS API URL taken from existing project/profile configuration. MariaDB and PHP/PDO MySQL are required.
- Separate DB per service; no silent adoption of a database owned by another project. Existing table and project checks remain; credentials in private config and existing encrypted vaults, no project archive secrets. Catalog DB verification invalidates on profile changes.
- Fresh property install uses the bundled, hash-pinned PHP runtime. Existing 0.4.16 remains supported by desktop; upgrade path is the separately pinned 0.4.16 → 0.4.17 package. Historical CBPM-specific upgrade archives are untouched and remain restricted to their original known target. Complete existing services are not silently replaced by website distribution. Unknown/mixed runtime files require investigation and are rejected.
- Existing catalog 1.2.2 runtime is still supported by desktop. Upgrade installer accepts only known runtime bytes, existing project binding and exact private configuration. No data migrations or demo import.
- Worker task construction follows verified account directory; the existing Alwaysdata scheduled-task API still requires its own configuration. Other hosting providers require cron setup in their own dashboard when no supported adapter exists.
- No MAL, license server or licensed module distribution changes.

## Installation
1. Prepare separate webhosting/account directory, MariaDB databases and DB users with necessary permissions, HTTPS domain, SFTP access and compatible PHP CLI/web runtime. WSET does not create the hosting account or MariaDB database/users.
2. In Server Manager → Connections, configure and verify the project's SFTP profile, account directory and public webroot.
3. In Databases and services, configure each DB and its HTTPS endpoint:
   - Property: https://YOUR-DOMAIN/api/property-v2/index.php
   - Furniture: https://YOUR-DOMAIN/api/furniture-v1/index.php
   - Rentals: https://YOUR-DOMAIN/api/rentals-v1/index.php
   Use separate databases; test connection first. Leave API token empty for new install (generated).
4. Install only necessary services. Explicitly approve schema creation only for a verified empty DB. Check API status.
5. For existing Property Service, take database backup and pause all workers before upgrade. Use installation/maintenance workflow. Runtime backup and automatic rollback on private probe failure; not an automated DB backup. If provider lacks the scheduled-task adapter, pause cron via provider dashboard. Use existing tasks page for Alwaysdata.
6. Publish the website and verify routes, properties, feeds, contents, modules and privacy.

## Acceptance limits
No live second hosting account was supplied. PHP CLI/MariaDB, Windows Electron installer and live HTTPS verification against a real server were unavailable in this execution environment. Tests use simulated server sessions and HTTPS responses. Production readiness not asserted. If a legacy service is partially missing or mismatched, do not manually mix versions; investigate and restore from its backup first. No remote production action has been performed.
