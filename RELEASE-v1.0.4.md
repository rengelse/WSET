# WSET v1.0.4 – Standalone Core & Distribution Optimization

Based on v1.0.3. No workspace, project, template ZIP or module ZIP is modified by this release's source changes.

## Changes
- Remove embedded website seed from installed editor (move to source-only test fixtures), remove REDsp demonstration listings and require real project data for preview.
- Example employees may be explicitly retrieved from the matching external template, when available.
- Preserve template ZIP import, folder synchronization, preview, project creation, switching and updating.
- Add dedicated module library page, read-only discovery of ZIP files in Modules, explicit import approval, and explicit assignment of a verified Smart Assistant module version to the active project. Importing a library version does not upgrade other projects. Legacy projects without a version binding retain the previous library default; new projects have no assigned assistant by default. Template export excludes the project-specific assistant version binding.
- Explicit app file allowlist and afterPack inventory checks before installer creation. Source fixtures, example websites and module ZIP payloads are excluded. Production dependencies and the existing approved compatibility renderer remain. Local footprint report: dist/wset-footprint.json (not a GitHub release asset).
- Version aligned to 1.0.4. Installer directory, app ID, updater and workspace layout unchanged. Full installer downloads remain enabled.

## Verification
Node test run: 233 tests, 225 passed, 0 failed, 8 skipped (unavailable external historical fixtures, optional dependency or integration prerequisites). Tested actual Mal 01 and CBPM project archives and synthetic versioned Smart Assistant module fixtures. Node 22.16.0 is older than declared project minimum. No Windows installer, actual Electron execution, full Astro build, or real GitHub update was performed in this environment. The actual afterPack hook and installer footprint must be verified on Windows. No measured installer size reduction is claimed.

The approved Mediterranean Premium compatibility renderer and related legacy mappings remain in core to avoid breaking existing projects. General external renderer execution and arbitrary new module types are not introduced. The existing property editing integration is retained; the property backend has not been extracted into a separate module.

## Build and manual release
Run `npm install`, then `npm run dist`. Upload only WSET-Setup-1.0.4.exe, WSET-Setup-1.0.4.exe.blockmap and latest.yml to GitHub Releases (rengelse/WSET), tag v1.0.4. Keep the footprint report locally. Verify installation and update on a test workspace before publishing for wider use.
