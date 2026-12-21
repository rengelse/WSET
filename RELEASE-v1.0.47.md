# WSET v1.0.47 – Startup & Packaging Hotfix

The v1.0.46 source included `designer/core/analytics-server-automation.mjs`, but the explicit `build/app-files.json` allowlist omitted it. Electron therefore could not load `server-manager.mjs` in the installed application.

- Include the missing module in the Windows application inventory.
- Validate the complete designer source inventory against the allowlist when electron-builder loads its configuration, before packaging. Existing afterPack ASAR inventory checks remain enabled.
- Add a regression test for the exact missing allowlist entry and missing packed file, and a clean staged application import test that reproduces ERR_MODULE_NOT_FOUND with the file removed and succeeds with the corrected inventory.
- Include the regression tests in test:packaging and test:core. Update application version and visible label.

Analytics server automation, templates, project data and server configuration behavior are unchanged.

Verification: 56 targeted tests, 55 passed, zero failed, one skipped (external fixture not provided). See qa-logs/v1.0.47-packaging-tests.txt. A clean allowlist-only staged Node import succeeded; the deliberately missing file reproduced the reported error. Actual Windows Electron/NSIS build and startup have not been executed in this environment. Build from a clean source directory using the existing npm install and npm run dist workflow; do not delete the WSET workspace.
