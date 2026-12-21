# WSET 1.0.240 – release candidate, not production-approved

Based on 1.0.239. Companion MAL-12 1.0.74. No license rights or manifest changes.

## Implemented
- Register binding now uses verified SFTP host, port, username, SSH fingerprint, account and webroot rather than local profile ID. Authenticated legacy bindings migrate; different targets require approval.
- Four private import targets in existing Server / FTP settings: New, Existing, Images, Furniture. Defaults preserve previous structure. Config persists in portable settings, without secrets. Client and PHP consume the same private `storage/property/import-targets.json` mapping. Only account-relative storage/imports paths are allowed. Existing nonempty folders are not moved silently. Custom map changes require one normal deployment of compatible template; direct transfers are blocked until the server map matches the profile. This is a safety limitation, not automatic migration.
- Broader normalized change comparison and selective updates for extended property facts, project reference, address, areas, construction, facilities, titles, media, and energy rating. Older server runtime rejects extended actions; PHP 1.0.74 advertises universalChanges. Manually edited fields and descriptions remain protected. Unknown fields are retained privately, never automatically exposed publicly.

## Verification
103 selected Node tests passed, including three newly added tests for profile replacement, custom paths/portable config and actual V4 update of project reference, terrace and build year. Existing test assertion prohibiting server image change replaced with the expanded action policy. Builder config and source inventory load successfully. Actual Windows installer and webhotel not tested.

## Not complete
This candidate does NOT satisfy the full 1.0.240 acceptance matrix. Complete field-by-field tests for all formats, safe description updates, removals, currency/category changes, changed restrictions for already published records, PHP bulk transactions and full server parity remain. Manual development metadata cross-PC synchronization, shared project media, preview parity and end-to-end safe furniture/analytics workflows remain. Custom path migration and complete desktop visual verification remain. Do not deploy to production on this evidence. No claim of verified real SFTP, PHP cron or Windows build. Full release requires these gates to pass.


# Trinn 1 – XML-motor / step 1 release candidate

Scope: WSET 1.0.240 and MAL-12 1.0.74. Version, template identity, license rights, and existing layouts retained. Steps 2–5 are not included.

Implemented: all mutable public field groups present in Kyero v3, RedSP v3 and RedSP v4 DEMO fixtures; changed/removed nested values; linked aliases; currency/price/price-range group; verified provider-controlled descriptions and titles; protected editorial texts and operator overrides; private original XML; blocked publication on changed supplier restrictions and on changed sale/rental/category eligibility; explicit restoration of previously restricted identity; stale date protection; safe media projection. No automatic reclassification/migration of a property between New/Existing or into rental storage; those structural transitions are detected and held for explicit resolution (preserves existing ID, metadata and mapping). Unknown supplier-specific data is retained in the private original snapshot, not published. Existing legacy descriptions/drafts with unknown editorial origin remain protected. Explicit review of non-older facts is permitted after an automatic price update across a format change; automatic price mode retains its stricter freshness check. No bulk PHP operation, automatic folder migration, shared development metadata or images, or new synchronization infrastructure has been implemented as part of this step.

Verification:
- WSET focused regression: 140 passed, 0 failed, including 83 new test/subtest results (73 real DEMO field-group cases plus parent/edge tests).
- WSET broad suite original RC: 865 passed, 93 failed, 258 skipped (1216 tests). Step 1: 948 passed, 93 failed, 258 skipped (1299 tests). Failure-name sets identical; full logs included. This is not a clean whole-app regression pass.
- MAL broad suite original and Step 1: 209 passed, 1 failed, 2 skipped (212 tests); failure-name sets identical. Existing actual PHP catalogue failure is not resolved by this step.
- PHP runtime syntax: 27/27 server PHP files. PHP CLI policy: 10 checks passed, including exact JS/PHP closed field-group and override-alias comparison. PHP source contract preflight passes.
- 79 cross-runtime parity vectors generated from WSET's actual XML sanitizer and patch function. Full DOM parity cannot execute in this environment (PHP DOM/XMLReader/curl missing; apt package host unreachable). The vectors are delivered with MAL full source and must pass on a PHP 8.3+ environment with DOM before claiming full PHP mutation parity. No real web-host/Windows build or visual verification performed.

Reproduce:
- WSET: `node --test tests/xml-engine-step1-v240.test.mjs tests/property-url-feeds-v1.0.201.test.mjs tests/universal-property-feed-v234.test.mjs tests/unified-property-approval-v239.test.mjs tests/property-register-reconnection-v232.test.mjs`
- MAL full source: `php scripts/test-xml-step1-v74.php --policy-only`; `php scripts/test-xml-step1-v74.php` (requires DOM; code 77 if absent); `php scripts/test-universal-property-feed-v72.php`; `node scripts/validate-project.mjs --contract-only`.
- Regenerate parity fixture from WSET: `node scripts/generate-xml-step1-parity.mjs /path/to/MAL/tests/fixtures/xml-step1-parity.json`.

Status: implementation delivered as STEP1-RC, not production-approved. Full PHP mutation parity and structural reclassification resolution remain explicit acceptance items; do not claim complete release. Step 2 follows only when the step 1 acceptance gates are resolved.
