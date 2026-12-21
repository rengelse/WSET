# WSET v1.0.348 / MAL-12 v1.0.97 — WP01 Translation Registry Completion

Baseline: WSET 1.0.347, MAL-12 1.0.96, Translation Engine 1.0.1 (unchanged).

## Scope
- Extend the existing `default-ui-catalog.json` in WSET and MAL, without modifying any pre-existing key/value in either catalogue. Existing locale-specific MAL text may differ from WSET defaults; those differences are preserved.
- 401 additional keys, 629 source keys in total (previously 228). 505 mapped source entries, 104 mapped to a previously selected key (legacy or already added). New keys: property 217, furniture 72, rental 92, common 20.
- Existing source strings and translations are copied from the audited renderer/runtime tables. The missing rental amenity labels have Norwegian/English/Spanish standard text supplied for the existing identifiers. Other missing target translations remain missing; the existing language workspace can translate them.
- Existing project loading (`migrateLegacyLocales`) merges the defaults without overwriting project values, including empty/manual values. Existing `languageEntries`, `languageReport`, language pack and translation batch implementations are unchanged.
- `TRANSLATION-WP01-MAPPING.tsv` is a development reference mapping source text to the selected registry key, not another runtime registry.

## Deliberately outside WP01
- The legacy local render lookups remain unchanged. WP02–WP05 must bind them to the existing registry; newly registered entries do not yet replace those lookups on a rendered website. Until then, the new entries are accessible under common template text where no page binding exists.
- No new language engine, no change to UI layout, record schemas, drafts, publishing workflow, or server service.
- The WSET default catalogue is shared by projects, as before; the new keys also appear as common template text until renderer page associations are available. Registry checks have been performed for the current Norwegian-source MAL baseline, and English/Spanish source defaults are present; arbitrary alternate default-language projects have not been end-to-end verified. Unknown provider-specific vocabulary still requires separate field-level handling.
- Source mapping covers the inspected text tables and selected direct labels; remaining renderer literals and PHP/JS parity must be verified when implementing the consumers. No claim of complete translated display yet.

## Verification
- WSET targeted tests: 17/17 passed, including 4 WP01 tests. Native MAL renderer fixture supplied. Existing translation engine tests use mocks; real Ollama inference not run.
- MAL source template contract and project validation passed (hosting warnings for native Property Service/PDO MySQL are expected in this environment).
- No Windows installer or live Alwaysdata publication tested; not a complete integration release.

- Native template archive/import/library/workspace checks: 17 passed, 1 skipped (production QuickJS unavailable). The mapping and release notes are included only in the Editor source archive to respect the existing MAL archive allowlist.
