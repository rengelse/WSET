# WSET v1.0.184 – Universal SEO Contract & Publication Integration

Baseline: WSET Editor 1.0.183 FULL SOURCE. Additive host contract only. Website SEO & Search Visibility itself is not yet shipped. Existing templates and external modules are not modified; the new feature requires a signed module and explicit production activation. No Analytics data or UI added.

- Add `finalizeWebsite` hook after furniture and consent finalization, before security and final verification; preserve previous hook behavior.
- Add restricted `website.search-publication` permission and host-owned `publish-search-metadata` operation. Static sitemap/robots, canonical and absolute hreflang, explicit indexing opt-in, known transactional exclusions, extensible crawler policy and optional signed PHP dynamic sitemap endpoint aliases.
- Keep manifest hashes consistent and reject conflicting files or invalid inputs atomically. Do not modify preview or private data. Generation reports use existing report mechanism. No provider-specific code or API calls.
- Document the contract in `UNIVERSAL-SEARCH-PUBLICATION-v1.0.184.md`.

## Verification

- Six new contract tests passed, including actual signed ZIP import, publisher approval, selection, per-project configuration, phase ordering, safe root documents, no arbitrary path access and rollback.
- Broader targeted suite: 42 tests, 33 passed, 7 skipped, 2 failed. The same two failures reproduced on untouched 1.0.183 using the same Security 1.8.0 input: stale assertion in `publication-phase-v1.0.139.test.mjs` and missing local legacy policy approval in `security-policy-publication-v1.0.175.test.mjs`. Not changed in this scoped release.
- Actual MAL-12 native renderer: 99 static-route entries; 84 eligible static, 12 excluded transactional/detail shells, 3 furniture PHP routes skipped (simulated finalized route for the separate renderer-only check); all 96 transformed HTML bodies byte-identical.
- Actual MAL-12 1.0.62 + Website Analytics 1.5.7 + Website Security 1.8.0 + signed synthetic SEO fixture: native rendering, template PHP staging, all host publication stages, security protection, manifest and route/layout integrity, 609 asset references, 269 public / 43 private entries, Publish/Backup/restore, 310 transfer-plan rows all passed. This is offline QA with test-only MapLibre placeholders, not a production deployment.
- Node available 22.16.0 (below package minimum 22.23.4). No Windows installer build, real external API calls, live server verification, actual dynamic sitemap data implementation, or MAL-01–11 tests. No guarantee that a search engine indexes/ranks a site. Test/private policy, live verification and provider APIs remain outside this release.
