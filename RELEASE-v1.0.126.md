# WSET v1.0.126 – Universal Private Credentials & Server Provisioning

Baseline: exact latest uploaded WSET v1.0.125 Analytics Dashboard & Presentation FULL SOURCE. No new dependencies. No template or Reviews module files changed.

## Implemented
- Optional signed `privateProvisioning` extension to universal contract v2, with dedicated permissions and strict parameter validation. Existing contracts remain supported. Separate private masked inputs and explicit action buttons in the module control panel.
- Reuse OS-backed encrypted storage through Electron safeStorage; private values excluded from project state, rendering, reports and publication packages. Scope includes exact project/root, release checksum and target. No plaintext fallback. Local deletion is not server deletion.
- Reuse existing authenticated SFTP session, pinned host fingerprint and managed publishing ownership/locking. Verify current export, server ownership, canonical paths and deployed bytes against signed PHP and current generated module files before retrieving secret. Fixed PHP CLI broker command with stdin, bounded request and response, no PTY, no key in command, no automatic retry. Return only declared boolean/numeric results. Generic consent revision support.
- Existing modules remain unchanged. No Google-specific branching or new public setup API. Existing Analytics presentation and ordinary file transfer paths remain intact. See UNIVERSAL-PRIVATE-PROVISIONING-v1.md for the module author's contract and acceptance boundaries.

## Verified in this environment
- Node 22.16.0: full test run 806 tests, 626 passed, 0 failed, 180 skipped. The seven new private provisioning tests are included (7/7). Tests cover signed manifest, public settings rejection, vault encryption, exact target isolation, published file/ownership/lock verification, cancellation, sanitized transport failure and actual local PHP CLI execution. Missing external fixtures and environment-dependent tests skipped. Log: qa-logs/v1.0.126-regression.log.
- Actual Reviews v0.9.1 module with original signatures, including upgrade from v0.9.0: 13/13 module foundation tests. Log: qa-logs/v1.0.126-reviews-compatibility.log. This is backward compatibility, not a live Google call or integrated v0.9.2 test.
- Chromium: two acceptance scripts passed against actual UI renderer with mocked IPC. Includes masked input and clearing after save, no private field in public setting controls, declared action call without plaintext key in the action request, existing report UI. Log: qa-logs/v1.0.126-browser.log.
- Source inventory allowlist corrected and checked; focused packaging tests 22 passed, 1 skipped, 0 failed. These are source/contract tests, not an actual Windows installer build.

## Not yet accepted
- Requires hosting account with SFTP + private SSH exec + PHP CLI. Pure FTP/FTPS/SFTP-only file hosting cannot provision via this contract. Real webhotel/SSH round trip, hosting permissions, secure OS key store in actual Electron, remote interruption/recovery, and domain mapping are not verified. This environment uses a Node version below the declared build minimum; no Windows installer generated. Dynamic UI strings are Norwegian; full three-language UI validation is pending.
- Reviews 0.9.2 must opt into the extension and bind its own broker protocol. Actual Google connectivity and actual review display remain unverified. Production release still requires live acceptance. Do not interpret fixture PHP success as real provider activation.
