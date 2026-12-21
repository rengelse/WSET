# WSET v1.0.24 – Performance & Release Hardening

Seventh stabilisation phase; baseline: WSET v1.0.23. Scope is WSET Core. No changes to the ten separately distributed website templates or Smart Assistant v2.0.0, no global UI/CSS redesign, and no production publication guard lifted.

## Improvements
- Coalesced concurrent template catalogue scans. Digest-bound thumbnail requests can use the most recent validated catalogue snapshot without rescanning the full library for each card. Import, create, live preview staging and switching still revalidate source archives; cached images do not grant authorization. Background prewarming now runs every 30 seconds instead of 5; the visible gallery still refreshes every 5 seconds and pauses while hidden. Renderer thumbnail cache is limited to 24 entries.
- Added bounded, project-scoped XML parse reuse for local catalogue and preview. The actual XML is reread and SHA-256 hashed every time; source identity and project scope are part of the key. No reuse of stale visibility or publication validation; returned results are isolated. Cache budget is eight entries, 8 MiB estimated serialized content/records and 10,000 rows per cached source. This is not a measured heap cap.
- Reduced repeated serialization of the project model during media-catalogue reference checks; retained conservative unknown-reference protection and excluded symbolic links in the image inventory.
- Export status verification now streams SHA-256 archive hashes rather than allocating a full ZIP buffer. All content checks and size limits remain in place.
- Fixed dynamic preview capability selection for trusted renderer aliases, including local homepage data and the map CSP.
- Strengthened application updates: match installer size between GitHub and latest.yml; stream SHA-512, verify exact name, regular file, MZ header, size and file identity after installation preparation and before launch. This is an additional integrity check, not publisher authentication or a full PE validator. Release verification uses the same streamed check, rejects duplicate top-level manifest fields and linked/empty blockmaps. Full-installer downloads remain enabled; differential updates remain disabled pending Windows validation.

## Quality assurance
- 382 regression tests: 366 passed, 0 failed, 16 skipped (all ten actual template ZIPs and current Smart Assistant v2.0.0 provided as fixtures).
- All 11 new targeted tests passed. These include actual disk tampering, stale archive authorization, actual XML update, conservative media reference protection, streaming archive hashes and dynamic renderer alias HTTP checks.
- All 124 JavaScript runtime source files passed syntax validation.
- Final local benchmark, median: warm thumbnail lookup for ten actual ZIPs, 3.429 ms to 0.023 ms (5 rounds); warm parsing of a synthetic 1,000-property XML file, 81.431 ms to 6.065 ms (10 rounds). Exact result equality checked. These are component timings, excluding the GUI, IPC, initial scan, file reads in the XML benchmark, and Windows runtime. Earlier measurements differed under load; do not extrapolate to whole-app speed.

## Outstanding acceptance
No real Windows Electron/NSIS install or update was performed. Authenticode, blockmap content, full build footprint, cold startup, CPU/RSS and visual runtime acceptance remain open. Historical fixtures and native Sharp are unavailable; 16 skipped tests remain. Node v22.16.0 is below the declared minimum, and npm dependencies are absent. `npm audit --omit=dev --package-lock-only --offline` returned ENOLOCK; no dependency vulnerability clearance or reproducible lockfile is claimed. Keep the existing PHP XML and universal AI publication guards. Actual hosting and automatic rollback after reconnect are still pending. See `RELEASE-ACCEPTANCE-v1.0.24.md` for acceptance gates. No differential update or dependency version changes introduced.

## Build
On a suitable Windows build machine: `npm install`, review the dependency audit and lockfile, `npm run dist`, `npm run verify:release`. Manual release tag `v1.0.24`; title `WSET v1.0.24 – Performance & Release Hardening`. Upload the verified installer, blockmap and latest.yml only after the release gates are satisfied.
