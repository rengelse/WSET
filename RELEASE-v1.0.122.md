# WSET v1.0.122 – Unified Renderer & Localized Settings

Authoritative base: user-supplied WSET v1.0.121 Unicode Renderer Compatibility Hotfix. This release merges the generic localized-settings improvements from the separate v1.0.120 Universal Collapsible Localized Settings branch without replacing the actual renderer hotfix history. Both prior renderer release notes are retained.

## Changes
- Generic signed-manifest localized `sections`, independent collapsible content and translation groups.
- Opt-in `fillEmptyDefaults` restores empty/whitespace-only fields from available same-language defaults, preserving custom nonempty values.
- Generic `reviewMarkers` and named field/locale review blockers; no bypass of required review.
- Package version and UI statusbar updated to v1.0.122.
- All four renderer/preview files and the Unicode regression test are byte-identical to the supplied v1.0.121. No changes to templates, sandbox policy or module archives. Privacy & Cookie Consent v1.2.2 is reused unchanged.

## Verification
- WSET full local regression: 599 passed, 0 failed, 175 skipped (774 total).
- Focused renderer/localized-settings suites: 20 passed, 0 failed, 2 skipped (included in full suite, with external fixtures enabled separately). Tested actual four latest template source trees in trusted fixture harness, earlier template ZIP imports, and Unicode compiler normalization. Real QuickJS/WASM unavailable; two real WASM gates skipped.
- Privacy v1.2.2: 73 Node tests and 10 Python scanner tests passed, zero failed/skipped; includes signed import, upgrade, preservation of existing texts, MAL-12 integration, review diagnostics. Chromium: seven independent collapsed sections in both tabs, draft retention, named blockers, approval after correction and approved save; deterministic simulated APIs.
- No full Windows/Electron build, actual WASM execution, live translation provider or production publication verified. Local Node v22.16.0 is below declared build minimum v22.23.4; use project's normal supported runtime for packaging.

## Installation
Back up existing projects. Update WSET from v1.0.121 to v1.0.122, then import/select the existing Privacy & Cookie Consent v1.2.2 if not already active. Do not install the competing older v1.0.120 localized-settings source over the newer renderer branch. No template changes or module re-signing required. Verify actual Preview and Generate website in the installed environment before publication.
