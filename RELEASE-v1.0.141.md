# WSET v1.0.141 – Full Publication & Module Integration Integrity

Development candidate, NOT final acceptance. Based on v1.0.140; MAL-12 v1.0.56 unchanged.

## Changes
- Central consent: Analytics settings now expose a dedicated local preparation action. With explicit approval, configure the encrypted read key/domain; do not install standalone runtime or alter remote files. Full website SFTP/FTPS publication installs the coordinated runtime and private configuration. Without central provider, the existing standalone path remains. No consent/security bypass. Configuration is not an installation or successful verification.
- Core directly linked template CSS/JS entrypoints (`styles.css`, `designer-sections.css`, `site.js`, property and furniture entrypoints) receive SHA-256 query versions after normal finalization. Their filenames, contents, signed module assets and PHP code are unchanged. Manifest updated; final verification recomputes each version. Website Security owns its own asset transformation; no new query versioning in that mode. Not a recursive asset graph or CDN cache guarantee.
- Direct publication orders public HTML and non-API PHP after runtime assets; manifest last. Existing transaction checks preserved.
- Rental publication warning: deploy the private catalogue separately at `storage/imports/Property/Rentals/` alongside the `www` webroot. Website archives intentionally contain empty rental directory scaffolding only. No changes to rental API, data or template.
- Correct displayed version in editor and package inventory.

## Evidence
See `qa-logs/v1.0.141/`. New tests 5/5 (including staged real MAL-12 archive). Selected tests 37 passed, 6 skipped. Actual signed PCC 1.3.2 with staged MAL-12 1.0.56 archive in WSET pipeline: 111 documents, 363 versioned references. Controlled test policies, VM renderer, not production QuickJS. Analytics/Smart Assistant off in that integration. Real rental PHP HTTP: 6 homes and 29 images; missing manifest yields empty catalogue. The actual hosting fault is still unknown. Browser test blocked by local Chromium policy. Full historic suite before final UI version fix: 451 passed, 69 failed, 125 skipped; two UI version assertions addressed, see targeted rerun. 67 other failures are not cleared or accepted. No full Electron/Astro/QuickJS/Windows, remote FTP/SFTP or live HTTPS acceptance. Analytics 1.5.1, Currency and Website Security ZIPs not locally available. Do not claim production readiness or completed integration.
