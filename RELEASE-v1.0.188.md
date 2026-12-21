# WSET v1.0.188 – Universal Dynamic Furniture SEO Compatibility

Scope: only the WSET-owned dynamic furniture shell and its existing signed search-publication operation. No changes to MAL-12, Analytics, Security, module ZIPs, furniture storage or transfer format, UI/layout or existing project data.

- `designer/core/furniture-private-publication.mjs`: adds a host-owned inert PHP slot. Without a production search operation, it does not emit anything or change the existing policy.
- `designer/core/furniture-search-publication.mjs`: new bounded host adapter for actual furniture routes, with runtime robots, absolute canonical and reciprocal hreflang, using only enabled website locales and independently published catalogue records/fragments. Missing/unpublished or empty catalogue pages are not promoted. Known missing record and incomplete catalogue conditions are distinguished from confirmed 404. An unavailable/incomplete sitemap returns 503. No public data copy or file writes on the server. The new PHP helper rejects direct access.
- `designer/core/universal-search-publication.mjs`, `universal-runtime-rules.mjs`: late host-owned integration, before Security and final manifest. Adds optional signed boolean `includeFurnitureSitemap` to the existing `publish-search-metadata` operation. The v0.4.0 module continues to work with its existing sitemap index (it validates an exact set of paths). In production the separate `/sitemap-dynamic-furniture.php` endpoint is generated but not added to the index until an updated SEO module explicitly opts in. Existing index/static validation and automation remain unchanged. Reports count furniture listing locale routes, not package records. No arbitrary module PHP transformation permission.
- `build/app-files.json`: approve the new host code file. Version updated in package and UI.

The catalogue is read on demand; no webhotel changes or external calls are made by the host adapter. Actual indexing, dynamic URL notification and new module-side sitemap verification are separate work. Static structured data / Open Graph / image sitemap are not included in this host compatibility release. The existing independent furniture data transfer remains required to make packages publicly available.

## Verification

- 30/30 focused Node tests, including 3 new tests (signed contract, compatibility/opt-in, actual PHP execution with separate published package fixtures in no/es/fr). Includes missing record, malformed index, disabled language, draft package, actual canonical/hreflang, 404, 503, HEAD and POST handling.
- 25/25 packaging tests with actual MAL-12 v1.0.64 and source inventory verification.
- Actual archive pipeline with MAL-12 v1.0.64, SEO v0.4.0, Analytics v1.5.7, Security v1.8.0 and SMTP enabled, including final manifest and asset checks (609 references), Publish/Backup/restore and 331 transfer-plan rows. Offline renderer fixture uses placeholder map assets; no real SMTP or FTP/SFTP, Windows NSIS build, live crawl or provider submission tested.
- Two older test files (`furniture-single-index-v1.0.86.test.mjs` and `furniture-analytics-v1.4.test.mjs`) import the removed `ensureFurnitureBuildShell` export and fail at module load in both v1.0.187 and v1.0.188. Left unchanged as outside scope.

Commands:
```
WSET_TEST_NATIVE_TEMPLATE_ROOT=<unpacked-mal12> node --test tests/furniture-search-publication-v1.0.188.test.mjs tests/universal-search-publication-v1.0.184.test.mjs tests/furniture-private-publication-v1.0.76.test.mjs tests/furniture-catalog-v1.test.mjs tests/furniture-selective-v1.0.81.test.mjs
WSET_TEST_NATIVE_TEMPLATE_ROOT=<unpacked-mal12> WSET_TEST_NATIVE_TEMPLATE_ZIP=<mal12-zip> npm run test:packaging
node tests/furniture-seo-v1.0.188-actual-check.mjs <archive-directory>
```
