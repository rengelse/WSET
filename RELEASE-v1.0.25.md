# WSET v1.0.25 – Final Acceptance

Final local stabilisation increment following the WSET technical and functional audit. This is a candidate for Windows and hosting acceptance, not a production certification.

## Changes

- Unified portable filename validation for editable project paths and ZIP archive entries, rejecting Windows-invalid characters and reserved device names across platforms.
- Made project duplication exclusions case-insensitive for known private filenames and recovery history, preserving the source project.
- Bound safe project file reads to the validated file size and reject detected changes during reading.
- Added three regression tests that fail against v1.0.24 and pass after the fixes.
- Updated the version and added the final audit follow-up and repeatable renderer comparison script.

## Verification

- 369 regression tests passed, zero failed, 16 skipped (385 total).
- All three new targeted tests passed; all 124 JavaScript runtime files passed syntax validation.
- All 154 runtime files match the explicit Windows packaging manifest.
- Ten real estate templates: 1,430/1,430 matching renderer page/locale combinations; all local HTTP routes returned 200; no mapping errors in the comparison.
- Smart Assistant v2.0.0: ten real estate template offline export checks and one Generic Business offline export check passed, including actual PHP snapshot loading.
- All ten real estate templates passed offline export and simulated server publication, with byte-exact public files and preservation of server-maintained data.
- 99 distinct PHP files from the supplied templates and module passed syntax validation.

## Remaining gates

Windows/Electron runtime, native Sharp, full Astro build, reviewed lockfile/dependency audit, actual installer/upgrade and publisher signing, server PHP/XML contract, live hosting transfers, real REDsp/translation/AI integrations and representative performance measurements remain outstanding. Local tests used Node 22.16.0, below the declared minimum. The existing universal production and empty XML publication guards remain in place. See `FINAL-ACCEPTANCE-v1.0.25.md` and `RELEASE-ACCEPTANCE-v1.0.24.md`.

No changes to distributed website templates, Smart Assistant, global CSS or existing dependency versions.
