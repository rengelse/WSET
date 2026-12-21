# WSET v1.0.15 – Complete Real Estate Template Collection

Authoritative base: the user-supplied WSET v1.0.14 Smart Assistant 2.0.0 & Dynamic Real Estate Integration archive.

## Changes
- Registered four editor-owned, reviewed renderers: Property Explorer, Cinematic Estates, Interactive Property and Mediterranean Editorial. The existing six renderers are preserved. ZIP import still never loads executable renderer code from the archive.
- Renderer capability metadata now identifies classic, slideshow and dynamic homepages. The existing inspector and hero-video IPC handler consume this capability, rather than checking only the Mal 06 identity. Interactive Property labels the existing featured-section control as map and property list.
- All four new adapter files are on the explicit application packaging allowlist. No website templates, sample projects or external modules are bundled.
- Mal 09 requires the separately supplied v1.0.1 Import Fix: removed the developer-only tests/browser/interactive-property.py from its archive, bumped the package and template metadata, and updated README. No website runtime or project content was changed. Import validation was not relaxed.
- Existing Smart Assistant 2.0.0 code, content contract, approved versions and publication restrictions are unchanged. Universal test publication is still restricted to Mediterranean Premium; other templates use compatibility mode. No new AI implementation or publication permission.
- Existing template migration, staging and rollback rules are unchanged. A cross-template switch may be blocked when server/source code differs; a separate migration is required rather than overwriting backend files. New dynamic controls preserve the same project fields. Offline gallery previews remain sandboxed and do not connect to external catalogues or map services.

## Verification
- Node 22.16.0: npm test: 275 total, 262 passed, 0 failed, 13 skipped. See qa-logs/v1.0.15-node-tests.txt.
- All ten actual template archives (Mal 09 v1.0.1) imported into one library, all three cover entries checked, independent projects created and rendered. Four new template tests cover active ordinary pages/languages, HTTP gallery responses and local video resource, video file import, dynamic editing and save/reopen, unchanged archive bytes, project isolation, preserved synthetic AI reference and same-template compatibility mapping. Unknown identities are rejected; standalone allowlist and legacy regression tests pass.
- No real Windows/Electron run, live map/catalogue, actual Smart Assistant 2.0.0 module execution, production export/deployment or complete cross-template switching matrix certified. Node is below the declared build requirement and some dependencies/fixtures unavailable. The full Windows build is required on the user's PC. The gallery is intentionally offline; no claim of live map display inside WSET.
- A generalized external renderer execution system is intentionally not added: only editor-owned approved adapters remain executable.

## Build
Use supported Node >=22.23.4, npm install, npm test, npm run dist. Publish only WSET-Setup-1.0.15.exe, its .blockmap and latest.yml to GitHub Release v1.0.15. Import templates independently. Remove the invalid old Mal 09 ZIP from the external Templates folder before importing the corrected archive. No modification of existing project folders is required.
