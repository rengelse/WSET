# WSET v1.0.29 – Translation Module Integration

## Changes
- Removed Translation from the application settings menu. The existing configuration dialog is now opened from the selected Translation Engine card in the shared module library.
- Connected automatic text, website content and property description translation to a single module service. The service resolves and verifies the globally selected module before each operation; without a valid compatible selection, it refuses automatic translation. No legacy runtime fallback.
- Reused the separately maintained Translation Engine 1.0.0 source as a reviewed, packaged host runtime under `designer/runtime/translation-engine`. Core's former engine, runtime, download and content helpers delegate to that implementation rather than maintaining a second copy.
- Preserved `Settings/wset-translation.json`, existing translated website content, and the local Ollama model location. The selected profile limits available model choices. No automatic model download or automatic module selection.
- Serialized translation operations and changes to the selected program module; runtime instances are released when selection or workspace changes. Application modules remain separate from website publication and project-specific Smart Assistant configuration.
- Existing program and website module cards remain on one page with one import workflow.

## User migration
1. Install WSET 1.0.29, keeping your existing workspace.
2. Import `Translation-Engine-v1.0.0-MODULE.zip` in Websites > Modules if it is not already imported.
3. In the Translation Engine card, choose More > Select program version, then Configure. A previously valid selected 1.0.0 module is reused.
4. Check the existing model, hardware and keep-alive preferences, then run a test translation. Existing models need not be downloaded again if Ollama still has them.
5. Clearing the global selection disables automatic translation; manual editing and website language management remain available.

## Trust model and limitations
The import ZIP is still declarative (two JSON files). The host runtime is included as reviewed WSET code and supports Translation Engine version 1.0.0. Updating the executable runtime independently via module ZIP is **not** supported; later runtime versions need a corresponding trusted WSET runtime update or an explicitly designed authenticated loading mechanism. No arbitrary JavaScript, executable, endpoint or install script from a ZIP is executed. The standalone module source remains a separate maintained product. No module ZIP is preinstalled in WSET. Automatic translation controls in existing editor views may still be visible without a module; invoking them produces a clear module-selection error rather than translating via a fallback.

No changes to distributed templates, Smart Assistant, publication logic, global CSS or navigation beyond removal of the translation entry. Existing security and publication restrictions remain in force.

## Quality assurance
- Full Node regression: 405 tests, 389 passed, 0 failed, 16 skipped.
- 5 new service tests; 29/29 focused tests passed (including existing translation and module tests).
- Actual module archives checked with the extracted runtime using a simulated Ollama provider.
- Chromium module card and configuration dialogue checked with simulated IPC; no old topbar entry, explicit selection, preserved preferences, restricted model choices, test translation, clear selection.
- Two actual Nordic Modern offline exports with Smart Assistant enabled/disabled and Translation Engine selected verified: no translation runtime or settings in either publication archive.
- 132 JavaScript runtime files passed syntax checks; 162 installation manifest entries exactly match the designer inventory.
- The 16 skipped tests include unavailable historical fixtures/native dependencies; see regression log. Node v22.16.0 in this environment is below the declared minimum of 22.23.4.
- Actual Windows/Electron IPC, Ollama inference, GPU and process lifecycle, installer build and production hosting are not verified here. Full Astro production builds are not part of the offline export checks.

## Build
Use the Node version required by package.json (>=22.23.4): `npm install`, `npm run dist`. Tag `v1.0.29`; release title `WSET v1.0.29 – Translation Module Integration`. Existing manual GitHub release process remains unchanged.
