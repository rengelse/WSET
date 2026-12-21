# WSET v1.0.193 – Universal Server Target & Deployment Integrity

## Corrections
- Publication and server-side module actions resolve the account and public web root from the same server profile. The file explorer's standard directory is no longer a publication destination. On SFTP, empty account root or `/` resolves to the actual login home. Explicit paths must be canonical, and the web root must exist as an ordinary directory. SMTP retains its explicit profile-field requirement.
- Full publication, independent module deployment, Analytics, Security, private provisioning and content publication use the shared resolver. The transaction checks the selected target again before activation. Existing separate Security/Analytics installation workflows remain available.
- Ownership metadata is read/validated using a shared helper. A missing ownership manifest now names the exact server path and expected web root. Existing ownership belonging to another project or web root is rejected. No automatic adoption of unowned installations and no relaxed module file-ownership checks.
- UI target fields derive from server profile; content and website publication targets are not editable independently. No module or template package changes.

## Validation
- Targeted Node regression: 76 pass, 1 fail, 2 skipped (79 total). Four new target tests pass, including a website publication followed by independent signed Smart Assistant SDK fixture verification and repair on simulated SFTP, explicit and chroot paths, and absent ownership diagnostics. The single failure (legacy Security policy local approval) is independently reproduced on v1.0.192. No real SFTP transfer.
- Actual MAL-12 v1.0.64, Analytics v1.5.7, Security v1.8.0 and SEO v1.1.0: local generation, asset references, archive validation, backup/restore, transfer-plan construction pass. This is not individual live module installation testing. Smart Assistant production ZIP and other module packages unavailable for individual testing.
- Chromium Settings integration test passes with simulated IPC. Packaging test: 24 pass, 1 skip, using available MAL-12 native renderer fixture instead of older v1.0.56. Source inventory and syntax checks pass. Windows NSIS executable not built/tested.
- Wider legacy test run had 13 failures also reproduced on original v1.0.192 (old trust/fixture assumptions); two additional failures found during development were fixed and verified by targeted tests. Full regression suite not clean; see targeted logs.

## Installation/verification
Build as usual. Check Server / FTP > Tilkoblinger: account root must point to parent of website's public directory, and public web root must be correct. Use active project > Settings > Smart Assistant > Verify server installation. If previous publication already created the manifest in the correct location, no new full publication is necessary. If missing, inspect reported path and profile before repeating publication. Do not manually fabricate the manifest. Real server operation remains to be verified.
