# WSET v1.0.240 / MAL-12 v1.0.74 – STEP4 RC

Status: release candidate. Base: exact STEP3 RC source and template archives. No version, template-ID, license or published-site redesign changes. No production deployment.

## Changes

- Preview data is resolved through the existing verified server register, or its last verified cache when offline. A published project with no valid register displays unavailable/empty instead of local or demo listings. New projects can preview local XML. Old caches lacking exact public IDs require refresh. The project identity and access are checked again after asynchronous preview resolution.
- The register projection uses the PHP operator ID mapping, otherwise the same SHA-256-derived ID. Operator overrides, publication visibility, availability, updated timestamp, approved media, project assignments and project images flow into the preview. The server projection uses the existing HTTPS property-image bridge for local media and filters unsuitable external URLs; it does not substitute local image copies. Cached media still requires network availability.
- Homepage projection receives server rows and reports register source/timestamp. New-build homepage endpoint has catalogue, city/type/bed/price filters, sort and 12-item offset support. Text search for this particular homepage endpoint is a simple token match, not the full PHP localized search; catalogue page retains the existing localized search engine. Existing homepage featured behavior retained.
- Property preview: original currency, null prices, localized title/description fallback, shared project key in link, approved photos/floorplans, extended filters, missing-detail message, matching sort directions, 12 cards per page and all matching map markers. Loopback GET search forms allowed on property routes; POST still rejected. Not a byte-identical HTML replacement for the PHP public catalogue. Existing designer-only source banner retained/extended (Norwegian status text).
- Analytics: exact same verified server public IDs used for property enrichment, not unpublished local XML; dashboard origin must match Analytics connection for server-derived enrichment. Public detail lookup remains available; recovered Analytics report connection not mixed with local register. No separate target folder.
- Furniture: existing publisher and PHP runtime are reused without changes. Verified actual generated private catalogue and package/image PHP routes against a custom Furniture target using real PHP CLI and synthetic fixture data. No fifth target folder.

## Test results

| Suite | Pass | Fail | Skip | Total |
|---|---:|---:|---:|---:|
| WSET focused (native MAL-12 test fixture) | 39 | 0 | 11 | 50 |
| MAL-12 focused | 55 | 0 | 0 | 55 |
| WSET full STEP3 baseline | 957 | 93 | 258 | 1308 |
| WSET full STEP4 | 959 | 93 | 260 | 1312 |
| MAL-12 full STEP3 baseline | 212 | 1 | 2 | 215 |
| MAL-12 full STEP4 | 214 | 1 | 2 | 217 |
| PHP syntax (MAL-12 server scripts) | 27 | 0 | 0 | 27 |

Failure names (multiset of TAP `not ok` names) compared with the STEP3 full runs: no added or removed failures in either suite. The two new skips in the WSET full run are native-template tests deliberately skipped without a native template root; both pass in the focused run. The other focused skips are optional archive fixtures/native Sharp. Focused tests use the actual MAL-12 reviewed source renderer with the existing test-only executor, not production QuickJS/Electron. Real local HTTP route tests and actual generated furniture PHP scripts pass. Browser smoke test attempted: Chromium navigation to loopback HTTP failed with ERR_BLOCKED_BY_ADMINISTRATOR before page load. No browser visual pass claimed.

### Reproduce

WSET root (Node 22+, PHP CLI, set absolute unpacked MAL-12 source root):

```sh
WSET_TEST_NATIVE_TEMPLATE_ROOT=/absolute/path/to/MAL12 node --test tests/step4-preview-http.test.mjs tests/property-register-initialization-v236.test.mjs tests/furniture-private-publication-v1.0.76.test.mjs tests/analytics-property-resolution-v1.0.160.test.mjs tests/analytics-server-automation-v1.test.mjs tests/server-integration-v237.test.mjs tests/preview-media-v1.test.mjs
node --test tests/*.test.mjs
# Optional browser smoke, Python playwright and Chromium installed:
WSET_TEST_NATIVE_TEMPLATE_ROOT=/absolute/path/to/MAL12 python tests/step4-preview-browser.py
```

MAL-12 root:

```sh
node --test scripts/property-development-v73.test.mjs scripts/advanced-property-search-v1.0.61.test.mjs scripts/furniture-packages.test.mjs scripts/furniture-carousel.test.mjs scripts/preview-publication-parity.test.mjs
node --test scripts/*.test.mjs
find server -type f -name '*.php' -exec php -l {} \;
```

## Open acceptance gates

- PHP DOM/XMLReader/curl and PDO SQLite are unavailable here; full PHP XML mutation/parity, bulk approval and actual Analytics collection/report storage not verified. Public property PHP tests rely on the existing synthetic normalized-record fixture for the XML reader.
- Existing 93 WSET failures and 1 MAL-12 failure remain; they must be triaged for final release. No new failures in current full suite.
- Actual webhotel, two physical PCs, Windows install, production isolated runtime, native file picker, real external media and full responsive/visual/browser checks remain. Local test fixtures are not a substitute.
- The preview and public PHP are not yet verified pixel-for-pixel. Homepage text search differs as described above, preview status labels are Norwegian, existing live favourites/other interactive features need browser validation. No live Analytics configuration/secret changed.
- STEP5 has not been started. Keep release candidate designation, and test in a separate project before production deployment.

## Packaging

All three STEP4 ZIPs pass ZIP integrity checks. WSET's `validateTemplateArchive` accepts the STEP4 template and confirms `property.mediterranean-essence` / `1.0.74`.
