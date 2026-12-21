# WSET v1.0.320 – Furniture & Rental Database Foundation

Baseline: v1.0.319. Property Service v0.4.8, ULS v1.0.5, License & Product Manager v1.9.1 and shared project configuration are unchanged. This is source code, not a Windows installer or a live server deployment.

## Install on CBPM development first

The existing Alwaysdata MariaDB databases must exist (empty for first installation). Create them in Alwaysdata if missing and grant the selected MariaDB user schema creation, read and write rights on the respective DB only. No CREATE DATABASE, DROP, migration of existing data, or cron job is issued by WSET.

| Service | DB | Private runtime | Private config | Public gateway |
| --- | --- | --- | --- | --- |
| Furniture Service 1.0.0 | cbpms_furniture_dev | /home/cbpms/app/furniture-service/api.php | /home/cbpms/storage/furniture-service/config.json | https://cbpms.alwaysdata.net/api/furniture-v1/index.php |
| Rental Service 1.0.0 | cbpms_rentals_dev | /home/cbpms/app/rentals-service/api.php | /home/cbpms/storage/rentals-service/config.json | https://cbpms.alwaysdata.net/api/rentals-v1/index.php |

1. Back up server and DB, close other WSET clients. Open the CBPM development project and Server Manager → Databaser og tjenester. Connect using the existing verified CBPM SFTP profile (user cbpms, canonical /home/cbpms, web root www). The web root must exist.
2. Konfigurer Møbler. Verify host mysql-cbpms.alwaysdata.net, port 3306 and database cbpms_furniture_dev. Enter the DB username and password. The API URL is fixed. A blank token generates a random token or preserves the stored one. To reuse an existing installation from another authorized machine, enter its original 64-character lowercase hex token. The token is encrypted in the local OS vault. There is no token export/rotation UI in this release.
3. Select the service, Test forbindelse, then Installer. Review the explicit confirmation. The server checks all target paths, DB identity, required table names and columns, and project ID. It creates the schema only when empty, uses a DB advisory lock and shared publication lock, and creates private config, runtime and gateway without overwriting conflicting files. The health endpoint must verify the same service, project and schema over HTTPS before WSET reports success.
4. Repeat independently for Utleie with cbpms_rentals_dev. Use Kontroller installasjon to verify both. The catalog APIs should return {"items":[],"next":null} before any data is published; no demo records are loaded. A GET to route=health without token must return HTTP 401, POST must return HTTP 405.
5. Verify existing Property Service, website and cron tasks remain unchanged. Do not deploy to CB1 production until real MariaDB/PHP/HTTPS checks and the content integration releases are complete.

## Schema and API contract

Each database contains cs_meta, cs_entries, cs_translations, cs_media and cs_imports. Furniture adds cs_suppliers, cs_rooms, cs_products and cs_property_links (9 tables total). Rentals adds cs_amenities and cs_season_prices (7 tables total). The original native JSON payload can retain all existing fields (including nested price, delivery, FAQ, rules and document references); relational children are available for the later integration. `public_payload` is separate from the private `payload`; only explicitly published, non-demo records with a public projection can be returned. Media references are paths, not binary blobs. The demo ZIPs are not shipped or inserted into the DB.

GET ?route=health (X-WSET-Token header required), GET ?route=catalog[&after=ID] (20 items/page), GET ?route=detail&id=ID (published non-demo only). No mutation routes, import, booking, publication writer or website cutover are provided in this foundation release. Actual content mapping and transactional writes are for v1.0.321 and v1.0.322. The JSON projections must be generated and validated by the future authenticated publisher; never copy private payload wholesale to public_payload.

## Recovery and limitations

MariaDB DDL implicitly commits. A failed schema build can leave partial tables; installer deliberately rejects such a database and does not drop or auto-repair it. Investigate and restore from backup or provision a new empty approved development DB before continuing. If schema is ready but some exact runtime files are missing, installer can add them with the same credentials/project/token. Existing files with different bytes (including changed password/token) are rejected. This release does not provide credential rotation, destructive uninstall, automatic upgrades, or recovery of a lost token. Do not blindly remove a server lock after interrupted SSH: check no installation/publication is still running first. Existing credentials/paths need to be corrected by an authorized administrator, not overwritten by this bootstrap.

## Verification

39 targeted Node tests passed (new catalog contract tests and existing database, lifecycle, diagnostics, shared-config regression tests). PHP lint and real CLI rejection of wrong target passed; Chromium renderer test passed using simulated IPC. Program file inventory passed. No live MariaDB/PDO MySQL, Alwaysdata, Windows/Electron build, or full regression suite was available/executed. Production database names and deployment are intentionally not enabled. The release is ready for controlled development testing, not certified production operation.
