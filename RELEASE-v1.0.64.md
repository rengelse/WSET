# WSET v1.0.64 – Universal Module Capability Completion

## Scope and acceptance

Build on v1.0.63 without changing the approved project overview/task UI, templates, original module packages or existing project settings. This release adds generic capabilities to the signed v2 module contract. Existing Smart Assistant, Website Analytics, Website Security and Translation Engine packages remain supported through the established release ABIs and compatibility adapters. Their new compatible signed versions need no host source changes. A previously unknown compatible module ID can use the new features without any per-module host code.

This is **not full removal of the legacy adapters**. Their complex UI, provisioning, translation and whole-package security runtimes are not migrated by these extensions. An arbitrary future requirement outside the supported contract may need a host update. Avoid treating a signature as a sandbox; no generic native code execution is introduced.

## Implemented

- Signed manual HTTPS report action, explicit user confirmation of destination and version, GET only. No redirects, private DNS targets or arbitrary runtime URL/header selection. Public IPv4 address pinned for TLS, response and time bounded, only declared numerical metrics passed to report storage. No HTTP calls during import/build.
- Separate encrypted local bearer credential storage using Electron safeStorage, isolated by project/root, exact signed version, action and URL. UI supports save/delete without echoing secret. Changes invalidate visible reports. Credentials never enter public settings or production ZIPs. No plaintext fallback.
- Hash-checked, namespace-scoped JSON replacement during `finalizePackage`, with separate permissions and atomic commit. Public manifest hash updated. No cross-module/host writes and no arbitrary HTML/JS/PHP rewriting.
- Host inventory, IPC authorization, contract and test updates. UI changes restricted to optional HTTPS actions in universal module panels plus the version label. Existing modules need no reimport.

See `UNIVERSAL-MODULE-CAPABILITIES-v2.md` for supported operations and limits. Tests use ephemeral signing keys and a test AES-GCM vault; no production secret or signing key included.

## Verification

See `qa-logs/v1.0.64-capabilities.txt`, `qa-logs/v1.0.64-regression.txt` and `qa-logs/v1.0.64-packaging.txt`. Simulated HTTPS transport and encryption-provider tests verify host boundaries, not live TLS or Windows safeStorage. Actual CBPM offline build uses the real template scripts with a simulated Astro installation. Full Windows/Electron installation and live hosting remain unverified.

Final regression: 71 passed, zero failed, two skipped (external template fixture and a separately staged Analytics ZIP pair). Eight capability tests are included in the 71; both Chromium UI smoke tests passed separately with simulated IPC. Actual CBPM offline generation with Security on, Analytics both off and on, passed (144 pages per export); combined signed Smart Assistant/Analytics/Security tests and translation runtime tests also passed. Source inventory and syntax checks passed. No Windows binary was built.
