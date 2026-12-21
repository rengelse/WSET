# WSET v1.0.14 – Smart Assistant 2.0.0 & Dynamic Real Estate Integration

Authoritative base: supplied WSET-Editor-v1.0.13-Smart-Assistant-2.0.0-Compatibility-FULL-SOURCE.zip. This base already contained the first five trusted property renderers. The independently developed Dynamic Real Estate v1.0.13 changes have been merged into it, not the other way around. Both original release descriptions are retained (see RELEASE-v1.0.13.md and RELEASE-v1.0.13-Dynamic-Real-Estate.md).

## Changes
- Register Mal 06 (property.dynamic-real-estate) alongside Mal 01–05.
- Import local MP4/WebM hero videos (60 MiB maximum), support preview MIME types and local media CSP, validate referenced video files, retain video references when mapping content, and include required editor-owned adapters in the packaging allowlist.
- Expose the Dynamic Real Estate hero, motion, featured property and area controls through the existing editor interface.
- Preserve the supplied AI 2.0.0 compatibility allowlist, error messages, common content contract, module selection, and publication safeguards. No separate AI implementation is added.
- Universal manual test export is still approved only for Mediterranean Premium with exact module versions 1.9.18-module.32, 1.9.19-module.33, and 2.0.0. Other templates remain restricted to compatibility mode; no new universal-export approval or direct FTP publication is enabled.
- No changes to the six distributed template ZIPs, standalone installation policy, updater or workspace storage.

## Verification
- Node 22.16.0: npm test, 269 tests, 256 passed, 0 failed, 13 skipped; see qa-logs/v1.0.14-node-tests.txt.
- All six real template ZIPs were imported into a shared temporary library, their desktop preview entries checked, projects created and annotated home pages rendered. Dynamic settings and a synthetic, correctly shaped module reference were saved and reopened without affecting other projects.
- Exact AI version checks, universal renderer restrictions, standalone packaging tests and local video import tests passed. AI production code and the content contract are byte-for-byte unchanged from the supplied base. Previous v1.0.13 AI export and acceptance logs are historical evidence, not new end-to-end tests in this release.
- JavaScript syntax checks passed on the changed code. The actual Smart Assistant 2.0.0 module ZIP was not available here; the new merge test exercises a module reference, not a real installed module. Windows/Electron, full Windows distribution build, live AI and production deployment are not verified. Skips involve unavailable integration fixtures or dependencies (including Sharp); Node version is below the declared >=22.23.4 requirement.

## Build
Extract to a new source folder. Use the supported Node version, npm install, npm test, npm run dist. Publish only WSET-Setup-1.0.14.exe, its .blockmap and latest.yml to GitHub Release v1.0.14. Import templates and modules independently of the application.
