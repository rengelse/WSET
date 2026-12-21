# WSET v1.0.59 – Legacy Module Migration & Independence (first migration)

This is a partial migration release, not final acceptance of complete module independence. Existing projects, templates, legacy module packages, UI layout, deployment paths and settings remain unchanged. Version and statusbar updated to 1.0.59.

## Translation Engine

The existing program v2 contract now supports an optional Ed25519 signature for new releases (not the pinned 1.0.1 release). The normal library checks publisher trust on import and subsequent resolution. Selection through Electron requires a separate explicit content-bound approval for local runtime code. Native JavaScript runs with user privileges, not in a sandbox. The approval is stored under `.local-runtime-approvals`, separate from PHP deployment approvals. Each distinct version/content needs approval; imported code is not run during import or selection. The original v1 runtime and unsigned v2 independently approved digest mechanism remain available. The selected runtime is checked again immediately before loading and executed from the verified snapshot. Old selections and original `wset-translation.json` settings path remain intact.

`module-sdk/translation-engine/` is a standalone, unsigned source kit (candidate 1.1.0) extracted from the existing WSET runtime. It preserves local Ollama, hardware/fallback configuration, translation, markup preservation and download APIs; its entry point accepts the v2 host interface and handles the existing provider setting. It does not depend on WSET imports. A maintainer must review and sign the source using a controlled release key before import. No production key was available or invented; the test keys are ephemeral and are not part of this release. See LEGACY-MODULE-MIGRATION-v1.md. No existing installed module needs replacement.

## Remaining migration

- Smart Assistant: existing adapter, renderer version checks, and project content mapping remain. Actual production module ZIP not available in this test run.
- Website Analytics: original fixed SHA-256 release inventory, feature/version matrix, consent and conversion adapters, server provisioning, report client and archive verification remain. The actual v1.3.0 ZIP passed the legacy provisioning, payload and PHP auth regression tests. Removing fixed hashes without introducing an equivalent trusted signed release inventory across generation, transfer and restore would weaken security. Do not bypass these checks.
- Website Security: existing signed release updates already work within the dedicated protocol; Python execution, package transformation and report adapter remain host-specific. Full generic migration requires reviewed capability contracts, not unrestricted arbitrary runtime code.
- Reach & Distribution: no production module ZIP or complete integration in the baseline was available to migrate; its integration must be assessed separately.
- Generic secret access, external HTTP, full legacy UI migration and final acceptance are not implemented. No changes to the existing template/module packages.

## Verification

`qa-logs/v1.0.59-regression.txt` (47 pass / 10 skip) and `qa-logs/v1.0.59-legacy-regression.txt` (27 pass / 2 skip): total 74 passed, zero failed, 12 skipped. The five new tests include signed synthetic version changes and actual extracted runtime with mocked local Ollama. The real security v1.6.0 package and CBPM pair were exercised by existing tests, and Analytics v1.3.0 PHP/payload/provisioning tests passed. This does not verify an installed Ollama model, full Windows/Electron UI, production Astro build, or a remote deployment. Source inventory check passed. Build as before with `npm install` and `npm run dist` on Windows. Node test environment v22.16.0 is older than declared project minimum; production build not attempted.
