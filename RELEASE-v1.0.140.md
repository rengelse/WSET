# WSET v1.0.140 – Publication Completion Reference Fix

Targeted development fix based on v1.0.139. MAL-12 v1.0.56 and all module contracts are unchanged.

## Change
- Remove the obsolete `restoredRuntime` warning branch in `designer/main.cjs`. The v1.0.138 source-integrity gate replaced automatic runtime restoration; the remaining branch referenced a variable that no longer existed. It ran after `generatePublishWebsite` returned but before export bookkeeping and the IPC result.
- Preserve strict `verifyActiveTemplateSource`, the raw and final publication checks, module processing, backup creation and publish bookkeeping. No restoration fallback is reintroduced.
- Add five tests executing the source of the registered export handler with test doubles for host services and the build boundary, including module metadata, successful completion, failure, report warnings and dependency-install cancellation. Include these tests in `test:architecture`.

## Verification
- Five new handler tests passed. Selected active suites: 26 passed, 0 failed, 10 skipped. The real MAL-12 v1.0.56 archive and native template graph were included (trusted VM harness, not QuickJS).
- An additional historical suite still fails at import because it references the removed `ensureFurnitureBuildShell` export. This is recorded in `selected-tests.log`; it was not silently rewritten or counted as passed. Other historical failures from v1.0.138 remain open.
- The staged MAL-12 archive pipeline passed checks for 108 raw and 111 final documents, including furniture PHP conversion and the rental API. This reuses the actual staged build fixture, not a fresh Astro build; optional modules are disabled in that check.
- Static TypeScript diagnostic scan of main.cjs, website-generator.mjs, publish-workspace.mjs and publication-stages.mjs found the two obsolete identifier references before correction and no unresolved application names afterward. The remaining diagnostics are Node host globals (`__dirname`, `setImmediate`) because the isolated scan did not load Node type declarations. Not a complete application type check.
- JavaScript syntax and source package inventory checked. Logs are under `qa-logs/v1.0.140/`.
- Actual Electron/Windows execution, QuickJS, full Astro build and actual Smart Assistant module publication are not verified by this release. Full Integration & Acceptance remains open.
