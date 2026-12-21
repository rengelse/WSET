# WSET v1.0.170 – Publication Pipeline & Module Integration Integrity

Baseline: WSET v1.0.169. Only WSET source changes; template, signed module packages and existing customer data are not changed.

## Corrections
- Website Security v1.7.0 audit-only mode is allowed to externalize exactly `wset-structured-webroot-v1.json` when the original matches the known format 1 / structured-test contract, the runtime reports the removal, and the relocated bytes are identical to the original. Missing/invalid relocation or conflicting private metadata stops publication. No other public file is newly exempted from byte preservation.
- Store that metadata under `app/wset-security/` in the private ZIP and local Publish/Backup, not the public webroot. The automatic server transfer plan omits the two exact local-only metadata paths. Existing removal-list behavior records files removed from the public archive; existing deployed copies are not silently deleted from the server.
- Existing signed module verification, Analytics inventory checks, public manifest hash checks, resource parity checks, transaction and rollback behavior remain in place. The existing shared publication stage composition is used by both ordinary publication and template update/switch; no separate bypass was introduced.

## Evidence
- The six-module test using actual MAL-12 v1.0.61 and signed module archives reproduces the exact user-reported `audit-only endret offentlig fil: wset-structured-webroot-v1.json` on unchanged v1.0.169. The same test passes on v1.0.170: Smart Assistant 2.1.3, Analytics 1.5.5 (traffic, property, AI, conversion, furniture), Security 1.7.0, Privacy/Cookie 1.3.2, Currency/Pricing 1.0.4, Reviews 1.0.0. All 11 common stages run; 290 public and 130 private entries, 2,274 versioned asset references. Publish, Backup, restore and the 418-row server transfer plan pass.
- Security-specific suite: 15 passed, 0 failed, 2 skipped (17 total). Covers actual signed runtime, exact relocation, referenced/unknown marker retention, private collision failure, policy install/repair/rollback with simulated transport.
- Broader selected regression: 64 passed, 5 failed, 6 skipped (75 total; includes security tests). The same five failures reproduce on unchanged v1.0.169: two stale imports of removed furniture exports, two outdated Analytics IPC fixtures without publicationRoots, and one obsolete security layout assertion. No new failures in this selected run. Full WSET suite not run.
- Source inventory and modified JS syntax checked. Logs are in qa-logs/v1.0.170/.

## Test limits
The six-module check uses actual native template rendering, actual module bytes and PHP staging/package scripts, with test-only MapLibre placeholders and VM renderer graph execution. It exercises the actual shared post-render module pipeline and archive validators, not a complete npm/Astro/Electron/QuickJS build. The template switch regression exercises IPC/transaction with an injected build; it is not an end-to-end native Windows switch. Cookie review text is synthetic test data; Reviews provider is disabled in fixture settings. No live Google/assistant/exchange-rate requests, production PHP execution, webhost uploads or database changes. Node 22.16.0 in the test environment is below the application's declared minimum 22.23.4. Skips are fixture-dependent.

## Update
Replace WSET program source via the normal installation/build process. Keep projects, modules and existing Publish/Backup data intact. Open the original project and run a new template update check from MAL-12 1.0.60 to 1.0.61 with active modules unchanged. An actual missing or unapproved module continues to block. No module reinstallation or server changes required for this WSET fix. Verify generation before separately choosing to publish. Do not disable Website Security to work around a genuine failure.
