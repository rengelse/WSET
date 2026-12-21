# WSET v1.0.28 – Program Module Architecture

## Improvements
- Added a trusted application-module scope alongside the existing website-module scope.
- Extended the existing module library, ZIP inspection, discovery, import, checksum verification and archive/restore flow to support the Translation Engine declarative contract.
- Added explicit workspace-wide program version selection without automatic runtime activation or changes to project data.
- Kept both module types in the existing module library grid with a single import action and no additional navigation or filters.
- Added program-module protection against website assignment, unknown adapters, unsupported model profiles, executable payloads and unsafe paths.
- Preserved Smart Assistant's existing project-specific configuration and website build/publication resolution.
- Preserved the existing translation runtime, settings, models and UI until the separate Translation Engine release and integration.

## Quality assurance
- Full regression: 400 tests, 384 passed, 0 failed, 16 skipped, using all ten available property templates and actual Smart Assistant 2.0.0 archive.
- Eight new program module tests; all passed.
- 25 targeted module, integration and standalone tests passed.
- Existing and new Chromium module UI tests passed using simulated Electron IPC; four viewport widths tested.
- 125 JavaScript runtime files passed syntax validation; all 155 entries in the application file manifest exist.

## Limitations and transition
- v1.0.28 accepts only a declarative Translation Engine data package; no imported executable program code is permitted. The standalone engine/module delivery and runtime integration are not completed by this release. No production Translation Engine ZIP is supplied; the test versions are synthetic fixtures. A separately executable runtime, if desired, needs a separately reviewed trust/isolation mechanism.
- Global program version selection is stored under the workspace module library and does not yet change the translation engine. Existing translation settings and Ollama downloads are preserved without migration. Runtime acceptance of the integration remains for v1.0.29.
- Actual Windows Electron, installer, native image processing, full Astro and hosting acceptance remain outstanding. Node 22.16.0 was used for local tests, not the declared production minimum. The 16 skipped tests remain unverified.
- No distributed website templates or Smart Assistant source changed. No global CSS changes.

## Build (Windows)
```
npm install
npm run dist
```
GitHub tag: `v1.0.28`.
Release title: `WSET v1.0.28 – Program Module Architecture`.
