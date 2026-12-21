# Testresultater v1.0.222

66 targeted Node tests: 64 passed, 0 failed, 2 skipped (original project/template fixtures missing). Test suite includes actual local LPM v1.7.4 integration with synthetic project/template and a test-signed Smart Assistant package. Two new tests cover the fixed localhost config and local activation preference persistence. The final targeted tests were repeated after a small additional check for disabled preference while a package is missing.

Chromium UI checks with controlled IPC responses: full and restricted account navigation, and additional normal login form (no force-online checkbox) with visible/enabled Smart Assistant switch. This is not full Electron/Windows execution. The full switch action and background timer on installed Windows, real commercial module packages, server-side publication and production deployment are not independently verified here. All 117 module-sdk files match v1.0.221 byte-for-byte. Package source inventory passes.

See qa-logs/v1.0.222-*.txt. Run with ULM_SOURCE pointing to the unpacked LPM v1.7.4 source. Use Node version supported by package.json for the Windows build.
