# WSET v1.0.30 – Translation Module Independence

## Improvements
- Retained the original translation controls in one module configuration dialog: engine/model, hardware, fallback, keep-alive, preload, cache, model warm-up, status, Ollama installer link, model download and cancellation, translation test and performance information.
- Connected engine selection to the translation configuration API; displayed selected module version and runtime status.
- Made test translation open by default; added a scoped responsive two-column configuration layout with no changes to the global navigation or module library layout.
- Added separately distributed runtime packages using program module contract v2.
- Verified the exact manifest, profile and runtime bytes against a separately approved content digest before execution; loaded the verified bytes directly.
- Pinned Translation Engine 1.0.1 and supported explicit, locally maintained approvals of compatible future runtime versions.
- Preserved one translation service, explicit global selection, existing preferences, installed Ollama models and compatibility with explicitly selected legacy 1.0.0.
- Preserved website/module separation. No changes to Smart Assistant or distributed templates.

## Quality assurance
- 409 regression tests: 393 passed, 0 failed, 16 skipped (Node 22.16.0 in the local test environment; older than declared application minimum).
- Four new runtime contract/approval tests passed with the actual 1.0.1 module archive, including receipt tampering, new version approval/revocation and execution through the external runtime path.
- 12 standalone Translation Engine tests passed and five standalone import checks passed.
- Chromium configuration-dialog test passed using simulated IPC, including provider, warm-up, download/installer, model limits and test translation.
- 133 JavaScript runtime files passed syntax checks; 163 files in the application allowlist match the source tree.
- Two actual Nordic Modern offline exports (Smart Assistant on/off) passed; no translation runtime, model or preferences in publication archives. No actual Astro build or live hosting test.

## Installation
Build/install WSET 1.0.30 first. Import `Translation-Engine-v1.0.1-MODULE.zip` through Nettsteder → Moduler, select 1.0.1 via Mer → Velg programversjon, then Konfigurer. Existing preferences and models are retained. Do not import the FULL SOURCE ZIP into the module library.

## Limitations
Only local Ollama/TranslateGemma is implemented. The stable host dialog and project-language contract remain in WSET. Future compatible runtime versions may be updated independently with separately verified release digests; no automated publisher signing/authentication or sandbox is implemented. Approved runtime has host privileges. The older explicitly selected 1.0.0 remains host-backed for compatibility; no implicit fallback is used. New provider contracts or incompatible host API changes still require Core changes. Windows/Electron runtime, actual GPU/inference, installer, dependency security and live hosting acceptance remain outstanding. See PROGRAM-MODULE-RUNTIME-CONTRACT-v2.md.
