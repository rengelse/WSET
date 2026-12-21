# WSET v1.0.13 – Smart Assistant 2.0.0 Compatibility

Based directly on the supplied v1.0.12 Coastal Lifestyle FULL-SOURCE, not the older v1.0.8 branch. No renderer implementation or Smart Assistant code is changed. One external module, pinned per project.

## Changes
- `assistant-industry.mjs`: exact allowlist for universal test export: `1.9.18-module.32`, `1.9.19-module.33`, `2.0.0`. Rejects unknown versions, prereleases, whitespace and non-string values.
- Export error and AI settings text reflect the approved versions; package and statusbar updated to v1.0.13.
- Contract and regression test updated. Existing projects remain in legacy mode unless explicitly configured otherwise. No changes to private runtime requirement, cleanup or server publication safeguards.

## Verification (this release)
- Node v22.16.0: 247 passed, 0 failed, 18 skipped (265 total), using the actual rc.27 project, previous public export and historical assistant archives available locally. Node is below the declared >=22.23.4 requirement; Windows runtime not tested.
- Skips: unavailable template ZIPs, historical module.1 ZIP and Sharp/image-conversion dependency. See bundled QA log.
- Original v1.0.13 module library: imported module.32 and v2.0.0 concurrently, pinned version selection verified, all 84 module files verified byte-for-byte.
- Both universal offline two-ZIP exports generated with the actual rc.27 project and v2.0.0: 176/143 assistant config scripts (estate/business); 88 knowledge records each; 402/201 public files and 100 private files each. Public/private separation and manifest hashes checked. One real (non-sample) service activated in test copies; sample/hidden services excluded.
- 31/31 HTTP acceptance checks on these new exports passed, including service follow-up, contact navigation, language switch, property selection and enquiry reference, catalogue comparison, and no estate fallback in business mode. Private URL returned HTML rather than private runtime data in local PHP test. The property fixture reconstructs data from nybygg.xml; original XML importer was not run.
- JavaScript syntax checks passed for three modified JS/MJS files.

## Limits / acceptance gates
Universal export is still restricted to Mediterranean Premium (`property.mediterranean-premium`, `cbpm-astro-v1`) and separate manual test deployment. Nordic Modern, Exclusive Living, Professional Services and Coastal Lifestyle retain the existing legacy compatibility mode, not newly approved universal mode. The two adapter tests use the same Mediterranean Premium renderer with different project configurations, not an independently verified business template. No full Astro build, real Windows Electron GUI, mobile/desktop visual acceptance, Sharp conversion, original XML import or production server deployment/rollback verified here. Direct universal FTP remains blocked. No new coverage for incomplete page-body, FAQ or general product knowledge exports. Do not use the generated test archives as production releases.

## Install
Unpack into a new folder; use the supported Node version, `npm install`, `npm test`, `npm run designer`. Import Smart Assistant v2.0.0 separately and select it for the desired project. For Mediterranean Premium only, explicitly select the universal profile for a separate test export; retain compatibility mode on existing production websites until acceptance is complete.
