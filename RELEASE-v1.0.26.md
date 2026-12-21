# WSET v1.0.26 – Module Configuration & Build Integration

## Changes
- Removed the module import/update control from the website generation dialog. The read-only status displays the selected version when AI is enabled; it is hidden otherwise.
- Module ZIP imports in Electron now affect the global library only. Existing projects are not attached or changed implicitly.
- Routed project enable/disable, select and remove operations through the existing project module management implementation. The previous select IPC remains a compatibility adapter; it no longer bypasses validation.
- Generation, template-switch build verification, publication status and direct website publication share the same project-scoped module resolution and compatibility checks. Explicit module references retain the selected version and checksum; missing or modified modules fail closed. Historical legacy fallback remains supported, and explicit activation pins the resolved reference.
- Removed the redundant assistant controls from the legacy brand sidebar. The website settings remain the sole configuration UI.
- Disabled projects build without an assistant module, while retaining any selected reference for later reactivation. Universal assistant exports remain test-only; production publication safeguards are unchanged.

## Quality assurance
- Node regression suite: 389 tests, 373 passed, 0 failed, 16 skipped. All ten supplied template archives and Smart Assistant v2.0.0 supplied via test environment variables.
- Four new regression tests; 16 targeted module/contract tests passed.
- Chromium: actual editor UI and export dialog, simulated Electron IPC. Active/disabled/missing states, no import control, and export calls verified.
- Mediterranean Premium, Nordic Modern and Interactive Property: six actual offline two-ZIP builds (assistant enabled/disabled), with real template and module staging scripts, validated public/private module components, stale-export detection and publication plan construction. Offline runner and isolated dependency fixtures, not Astro or live server transfer.
- Existing release acceptance limitations remain, including Node 22.16.0 in this environment (below declared 22.23.4), skipped tests, Windows/Electron runtime, actual Astro production build, live hosting, dependency security and the PHP/XML server contract.

## Distribution
WSET Core only. Templates and Smart Assistant ZIPs are unchanged. No global redesign or automatic project migration.

Build on a supported Windows/Node installation: `npm install`, `npm test`, `npm run dist`, `npm run verify:release`. Review dependency audit before production distribution.

GitHub tag: `v1.0.26`
Release title: `WSET v1.0.26 – Module Configuration & Build Integration`
