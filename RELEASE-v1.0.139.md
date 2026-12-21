# WSET v1.0.139 – Publication Stage Initialization Fix
Development candidate based on v1.0.138. No changes to MAL-12 v1.0.56 or module contracts.

## Corrected
- The initial layout check no longer accesses the later `securityPlan` lexical binding before initialization. Named assets are required at this stage.
- The initial check validates furniture HTML routes. After the existing furniture finalizer, the final checks still require PHP index/detail routes. The finalizer checks named module assets before security processing; the post-protection check retains its existing behavior.
- The normal renderer sandbox, manifest validation, API checks and build artifact rollback are unchanged.

## Evidence
- 16 selected tests passed, 6 skipped (external security fixtures unavailable). Includes 3 new phase regression tests and actual MAL-12 v1.0.56 import/render graph checks with the trusted test VM executor.
- Actual MAL-12 offline build and real staging/ZIP scripts, then WSET module publication pipeline: 108 raw and 111 finalized document checks passed, furniture PHP routes and rentals API present; pipeline manifest and ZIP validation enabled. Smart Assistant, Analytics and Website Security disabled; MapLibre files were test stubs. No real Astro build, QuickJS, Electron IPC, Windows or live module acceptance performed.
- Historical v1.0.138 failures have not been resolved by this targeted correction. This is not a full acceptance release.
- Reproduce phase tests: `npm run test:architecture`. Staged archive integration: `node tests/publication-phase-actual-check.mjs <trusted-staged-mal12-root>` (requires actual raw export archives and uses trusted VM in test only).
