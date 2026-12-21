# WSET v1.0.23 – Template & Module Contracts

Phase 6 of the WSET stabilisation plan, based on v1.0.22. This release changes WSET Core only. The ten distributed website templates and Smart Assistant ZIP remain unchanged.

## Changes
- Added an optional versioned `rendererProfile` declaration to the existing template contract. New property template identities can reuse an existing Core-owned renderer without adding executable adapters to WSET.
- Preserved existing template identities and rejected unknown, malformed, cross-engine or remapped renderer profiles. Archive manifest and project descriptors must agree; profile changes under the same template identity are blocked in update planning and execution.
- Exposed trusted renderer capabilities for slideshow, video, dynamic property features and interactive map. Editor UI and command validation use these capabilities.
- Added Core-owned module contract metadata and checked concrete template renderer compatibility. Project-scoped module assignments, explicit activation and exact module references remain in place.
- Extended universal Smart Assistant **test export** to all ten existing template identities for Smart Assistant 2.0.0. Earlier approved assistant versions remain restricted to Mediterranean Premium. New alias identities remain in compatibility mode pending separate verification.
- Added a project-specific industry override independent of template category, with existing defaults preserved and incompatible estate adapter combinations rejected at export.
- Retained private runtime snapshots, publication evidence checks, explicit build approval and the direct-publication block for universal test exports.

## Verification
- Final regression on released runtime source: 371 total, 355 passed, 0 failed, 16 skipped. All six new tests passed. Fifteen final focused contract/version/Nordic tests passed. All 123 runtime JavaScript source files passed syntax validation.
- Eleven offline export checks passed (ten real-estate templates and one Nordic Generic Business export).
- Six additional Node regression tests cover explicit trusted profile reuse, malformed and incompatible metadata, update restrictions, editor capabilities, project-scoped industry, and module assignment/activation. Actual Nordic ZIP profile alias import, export and reimport are included.
- Separate offline publication integration checks with the actual ten template sources and Smart Assistant 2.0.0: actual offline renderer, backend staging, two-ZIP packaging and WSET publication validation. The exported private runtime is loaded by the actual PHP `UniversalRuntimeDispatcher` and locale list verified. One additional Generic Business check uses an explicit restaurant industry on Nordic Modern.
- Existing direct-publication rejection test remains in the regression suite. Older tests that asserted the previous Mediterranean-only test-export policy were deliberately updated to assert the new policy.

## Limitations
- A new alias must genuinely implement the selected existing renderer profile; WSET does not infer a new layout or certify arbitrary template source by reading its manifest.
- New engines, new executable renderer implementations and new module types still need reviewed Core adapters. There is no general third-party plugin runtime.
- Universal mode is a test-export contract, not production approval. PHP runtime loading is not a full conversation, database, REDsp, browser or hosting test. Test runner uses actual offline scripts with Astro/MapLibre dependency fixtures; no actual Astro production build was performed.
- Windows/Electron UI acceptance, native Sharp, live FTP/SFTP, production dependency locking and PHP XMLReader/DOM server contract fixes remain open. No XML publication safeguard was removed.
- Existing projects retain their configuration; no automatic activation, industry override or template upgrade is applied.

Build: `npm install` then `npm run dist` (supported Node.js version; package declares >=22.23.4). GitHub tag: `v1.0.23`.
