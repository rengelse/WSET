# WSET v1.0.9 – Nordic Modern & Smart Assistant Integration

Authoritative base: WSET v1.0.8 Smart Assistant Industry Integration (user supplied). Merged the Nordic Modern compatibility delta from the parallel v1.0.8 branch against their common v1.0.7 ancestor. No template or module bundled; no changes to the separate Nordic Modern v1.0.0 ZIP or existing workspace files.

- Preserve industry profiles, per-project capability switches, module version validation, universal runtime generation, and existing publication safeguards.
- Register Nordic Modern renderer; add slideshow settings and media references; retain Mediterranean renderer.
- Both sets of source changes and their tests are included; update distribution allowlist and package version.
- Clarify in the AI settings that Nordic Modern currently supports the compatibility mode. Preserve the original universal export gate (Mediterranean Premium only, exact module.32) and check the renderer before generation. Do not silently change a stored profile. Direct server publishing safeguards are unchanged.
- Reconcile the shared AI content contract with the actual industry integration implementation. See ASSISTANT-CONTENT-CONTRACT-v1.md and the preserved RELEASE-v1.0.8.md.

## QA
Node v22.16.0 (below declared >=22.23.4). Full `npm test` with real Nordic Modern v1.0.0, Mediterranean rc.28.1 and rc.27 project fixtures: 261 tests, 248 passed, 0 failed, 13 skipped. Three new merge tests pass (including import/save/reopen of actual Nordic archive and fail-closed universal gate); all seven inherited industry tests and both Nordic tests pass. See qa-logs/v1.0.9-node-tests.txt. The v1.0.8 logs are historical, not a fresh end-to-end acceptance run. No Windows installer build, Electron UI run or actual AI module/server publication was performed in this merge. Real module.32 and future module versions still require separate acceptance. No universal cross-industry production approval implied.

Build with the declared Node version: `npm install`, `npm run dist`. Upload only matching EXE, blockmap and latest.yml to GitHub release v1.0.9 after acceptance. Import the existing Nordic Modern v1.0.0 template separately.
