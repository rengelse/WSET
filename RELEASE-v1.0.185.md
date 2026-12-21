# WSET v1.0.185 – SEO Package Inventory & Build Integrity

Narrow corrective release based on v1.0.184. The new `designer/core/universal-search-publication.mjs` was missing from `build/app-files.json`, causing the electron-builder configuration preflight to reject the source tree. Add exactly that file to the explicit allowlist, retaining all source and staged archive verification rules. Bump package and statusbar version. No SEO logic, module contract, project data, Security, Analytics or template functionality changed.

Verification:
- Reproduced the original exception by loading electron-builder.cjs before modification; configuration loads successfully after correction.
- Added a regression test for approved inventory, omission, unexpected files, and isolated import of universal-runtime-rules from the exact staged allowlist; removing the SEO file fails with ERR_MODULE_NOT_FOUND.
- All 25 packaging tests passed using uploaded MAL-12 v1.0.62 as the external test fixture; all six SEO contract tests passed. The initial packaging run without the required external template fixture had one fixture failure and one skip, resolved by supplying the actual template.
- Node 22.16.0 in this Linux environment, below declared package minimum. Actual Windows NSIS build and installer execution have not been performed here.
