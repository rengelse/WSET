# WSET v1.0.21 – Property & Language Integrity

Baseline: WSET v1.0.20 – Project Integrity & Recovery. Phase 4 of the WSET stabilisation programme. WSET Core only; no independently distributed website template or Smart Assistant module was changed.

## Property source integrity
- Distinguish valid empty Kyero v3 snapshots from malformed, truncated or unsupported XML. Local empty snapshots are accepted only as an explicitly confirmed replacement of an existing source.
- Add **Update source / Oppdater kilde** to the XML sources workspace. The existing stored filename is the stable source identity, so moving or renaming the incoming file does not change the identity when an existing source is selected.
- New sources receive a persisted independent identity; legacy filenames and source identities are preserved. Repeated imports from the same input path remain associated with the source where unambiguous. Exact duplicate files are rejected; overlapping external IDs and references require explicit confirmation before creating an independent source within the same category. External IDs are scoped to their source, not assumed globally unique.
- Preview removed IDs before replacing a source; require operator confirmation when any existing listing disappears, an empty snapshot is imported, or the previous input cannot be parsed. Preserve the previous exact XML plus an audit record with hashes, counts and timestamp in `project/backups/property-feeds/`.
- Validate UTF-8, reject duplicate and overlong identifiers instead of silently truncating them, decode XML entities only once, and use bounded source reads, safe project paths and staged writes.
- Unknown offer types no longer become sales through the local or legacy register. New imports with unknown types are rejected; legacy unknown records and rental records are excluded from the sales preview. The full website generator and category export stop before packaging unsupported XML.
- Local preview identity hashing uses the same source-code/NUL/external-ID input as the existing PHP public catalogue's default identity algorithm. Explicit operator-assigned server IDs remain server-owned.

## Language integrity
- Centralise the verified translation and universal assistant locale capabilities in `designer/core/locale-contract.mjs`; preserve website locale choices independently of runtime capabilities. Unsupported assistant locales are reported explicitly. No widening of the approved assistant renderer or module list.
- Preserve markup, links and placeholders during content translation, handle fields above the engine's 6,000-character limit by splitting at whitespace, and reject invalid/empty results.
- Route property draft translation through the existing content translation path. Guard asynchronous results by project session, draft identity, original language, original text and the target value captured at job start. Reject overlong/invalid draft output. Protect draft selection and editing while a translation is running.
- Validate the explicitly selected original description language and the website default language before preparing own property listings. Do not change supplier XML or introduce a second translation engine.

## Audit mapping
| Audit finding | Status |
|---|---|
| 022 Empty/invalid feeds | Local support and explicit removal confirmation implemented. Existing published PHP empty-feed contract remains incompatible; publication intentionally blocked. |
| 023 Unknown offer type | Local safeguards implemented, direct upload/website export guarded. Already deployed PHP/cron code is unchanged and requires separate server-side verification/correction. |
| 024 Stable source identity | Implemented with explicit existing-source selection and overlap confirmation. No global cross-vendor deduplication. |
| 030 Locale/translation consistency | Shared WSET capability validation and guarded translation implemented. Actual Ollama output and server locale behaviour remain unverified. |

## Verification
- Full regression: 352 tests, 336 passed, 0 failed, 16 skipped.
- 23 new property/language tests passed (13 targeted scenarios and 10 tests using actual template archives).
- Final targeted re-run after final bounded-read/staging/ambiguous-path changes: 39 tests passed, 0 failed, 0 skipped. The full regression was already in progress when these last local-feed changes were applied.
- All 121 WSET JavaScript runtime source files passed `node --check`.
- Explicit application package allowlist includes the new locale contract; standalone packaging test passed.
- All ten actual template archives tested with controlled Kyero XML, local catalogue, multilingual descriptions, stable identity, category export and hidden/empty preview. These are file/data tests, not Windows visual acceptance.

## Remaining limitations and release gates
- The existing template PHP parser explicitly rejects zero listings and existing server refresh guards reject large reductions. WSET accepts an operator-confirmed empty local source but deliberately blocks both category export and full site generation while such a source exists. It does not claim to have removed properties already published on a webhost. Resolve this with the safe publication/server contract in v1.0.22 (or a separate agreed compatibility release); preserve the no-unapproved-mass-removal rule. Existing remote server/cron code was not rewritten.
- Unknown offer types are rejected before WSET-mediated import/export; deployed PHP and independently supplied automatic server feeds are not patched by this release.
- Input-path fingerprints only assist ordinary reimports; for renamed/moved files, explicitly use Update source. Cross-vendor overlaps are not automatically merged. Existing corrupted source files can be replaced when their stored identity is selected or otherwise matched; no automatic repair of corrupted metadata.
- Previous XML snapshots are retained locally; no automatic cleanup or archive retention policy. Project backups/export policy from v1.0.20 excludes historical backup directories from editable project archives.
- Local feed writes are staged; source metadata is ancillary and not a cross-process transactional database. External file mutations and power loss during replacement are not fully tested.
- 16 existing skipped tests remain: historical archives/module fixtures, native Sharp and other optional runtime resources. No live REDsp network/cron verification, real Ollama/TranslateGemma translation quality evaluation, full Astro build or PHP XMLReader/DOM server integration performed. Actual Electron/Windows IPC, GUI behaviour, and installer acceptance remain outstanding. Local tests use Node 22.16.0, below the declared package minimum.
- No global CSS or navigation changes. UI modification limited to XML source update controls, status text and property draft operation guards.

## Build and release
```powershell
npm install
npm run dist
```
Tag: `v1.0.21`
Title: `WSET v1.0.21 – Property & Language Integrity`
