# WSET v1.0.118 – Universal Template Decoupling & Consent Integration

Status: development/integration candidate, not approved for production.
Authoritative base: user-uploaded WSET-Editor-v1.0.117-Universal-Template-Decoupling-FULL-SOURCE.zip. The separate v1.0.117 Universal Consent Integration branch is used ONLY as source of consent changes, with v1.0.116 as common ancestor.

## Merge scope
- All 52 nonoverlapping changes (including removed bundled MAL-12 renderer files) from the authoritative base are preserved byte-for-byte/absence-for-absence. No files from the authoritative base removed. No template archives or module archives modified.
- Transferred analytics-central-consent.mjs, analytics-publication.mjs, publication-stages.mjs, publication-transaction.mjs, main.cjs and both central-consent test suites, plus historical consent contract documentation.
- Shared application allowlist adds only analytics-central-consent.mjs; retains graph/sandbox and vendored Acorn. QuickJS dependency 0.31.0, renderer verification script and Electron unpack settings remain intact.
- Version bumped to 1.0.118 in package.json and UI. Historical v1.0.117 documents retained, not new test claims.
- Privacy v0.7.0, Smart Assistant v2.0.1, Currency & Pricing v1.0.3 are unchanged and remain the matching versions. Analytics v1.4.0 and Security v1.6.0 unchanged. Booking and Reviews excluded.

## Tests in this environment
- Full WSET suite (with current five module ZIPs): 602 passed, 1 failed, 160 skipped, 763 total. All seven central consent integration tests passed.
- Exact same full suite/environment on authoritative v1.0.117: 595 passed, 1 failed, 160 skipped, 756 total. Same existing failure: Protection, private manifest, local report, Publish/Backup, transfer and restore – Privat arkiv mangler: storage/imports/. No storage change made. Seven new passing tests, no additional failures observed.
- Focused combined suite: 39 passed, 0 failed, 9 skipped. Privacy v0.7.0: 50 Node tests against merged WSET and 10 Python scanner tests passed.
- Mandatory renderer gate BLOCKED: QuickJS WebAssembly runtime not installed/initialized. Actual template ZIP fixtures unavailable, Node v22.16.0 below declared >=22.23.4. No Windows/Electron installer, actual browser or live hosting verification in this turn. The synthetic renderer harness is not a real WASM security acceptance. Do not treat tests as production approval.

## Use
Replace only WSET source with this merged candidate (backup first); keep the three already delivered module ZIPs and original Analytics/Security ZIPs. Run `npm install` and `npm run test:packaging` using supported Node. Complete `npm run verify:renderer` with the required template fixture roots before production. Use full isolated staging publication, not independent Analytics provisioning in central mode. See prior consent documentation for configuration and outstanding real network verification.
