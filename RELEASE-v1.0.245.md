# WSET v1.0.245 – Account-Bound PIN Authentication

Base: corrected WSET v1.0.244. No change to license contract, program manifest, Password Vault, property workflows, or MAL-12.

- Local PIN and password account resolution require an explicit non-empty identifier; PIN attempts cannot fall back to the last active account. Ambiguous aliases fail closed. Existing per-account signed license, device identity, credential verifier and five-failure PIN lock are preserved.
- The encrypted local account index remembers the identifier of the last successful login (default on; unchecking the email preference on successful login suppresses prefill). Existing index records without the preference remain compatible. Neither the login PIN nor a session token is persisted by this preference.
- PIN status follows the entered identifier; in account settings it follows the authenticated user ID. Stale status responses are discarded and the PIN control is disabled for missing, unknown, or locked accounts. The existing PIN dialog explicitly displays the identifier and forwards the same identifier to the main process.
- Concurrent requests share initialization of one local runtime per account scope. No additional program files or packaging whitelist changes.
- Correct version text in login and status bar.

Verification: 44 selected Node tests (41 passed, 0 failed, 3 skipped: two external ULM integration fixtures, one delivered-module fixture). Chromium test of real WSET UI with simulated IPC passed. Source inventory and Electron Builder configuration loading passed. New tests use signed synthetic licenses, encrypted test storage, actual account-scoped authentication, and zero network access for PIN login; test equal PINs, missing/unknown/ambiguous identifiers, remember preference, separate attempt counters, restart and password unlock. Native Windows key storage, real license server and full NSIS build not run in this environment.

Installation: replace source with this complete release, preserve local license trust configuration, build with npm run dist. No new module or manifest required.
