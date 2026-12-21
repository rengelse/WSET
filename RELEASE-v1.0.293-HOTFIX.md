# WSET v1.0.293 – Native Template Export Validation Hotfix

Base: exact v1.0.292 DEVELOPMENT source. MAL-12 v1.0.96 organizer rewrites the portrait regex in listing.php. The previous guard recognized the source hash only. Pin the exact organized hash alongside the original reviewed source hash; no generic hash bypass. Diagnostics identify missing, mismatched or legacy runtime files. No change to server API, database, MAL template or UI (except version footer).

Regression: baseline reproduces the reported exception; same test passes with fix using MAL's actual rewrite function and ZIP parser. Active targeted tests: 44 pass, 3 skipped (external fixtures/Windows). Historical rc52 test fails import of removed legacyRenderer; pre-existing review-required classification. Source inventory check passed. Complete Astro/npm/Electron Windows build and real user project switch not run. Direct native website publication remains blocked as in v1.0.292. Server v0.4.5 verification remains pending. This hotfix is a development build, not general release approval.

Overlay UPDATE on clean v1.0.292 source, run npm run dist in normal build environment, install, retry MAL-12 v1.0.96 project update. Do not replace the MAL ZIP or change server settings for this error.
