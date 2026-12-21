# WSET v1.0.260 – Local Feed Test & UI Regression Recovery

Basis: WSET 1.0.259. MAL-12 remains 1.0.87; no PHP, template, publication routing, register or supplier restriction changes. No server patch required for this release.

- Restore direct, read-only supplier HTTPS fetch and format validation for `Test tilkobling` and `Valider XML`. Test branch runs before server gateway, source-mode migration and register access. A source may be disabled; test never activates it or writes a snapshot. The IPC operation is scoped as a local read, not a property server transaction. The test does not claim the server register's count of new properties.
- Restore the previous settings card grid and interval selector using existing stylesheet. Legacy local/manual modes are visibly disabled (not selectable); server-only publishing remains. Restore file table details, file handling group and own-image section. Obsolete local supplier import/publish controls remain removed. CSS unchanged.
- Explicit server diagnostic and `Synkroniser nå` remain separate server operations. The new test does not establish server readiness or fix invalid PHP responses on those separate operations.

## Verification
- 113 targeted Node tests: 111 passed, 2 failed, 0 skipped. Both failed legacy assertions also fail unmodified 1.0.259 (`automatic-price-integrity-v249.test.mjs`: assertions expecting the retired local queue preflight and local price scheduler). No existing tests were modified.
- Four new tests passed, including the actual IPC callback body with a server gateway that throws if invoked, actual user RedSP XML (500 rows, injected transport), project file hash equality, malformed XML/network error and non-test routing to server.
- Chromium UI test passed with mock IPC: direct test and validation offline, original three-card layout with two retired modes disabled, sync remains server operation. This is not an actual Electron/Windows run or live HTTPS connection to the supplier.
- Existing RedSP routing test passed: 431 eligible and 69 restricted, mock server transport. No live PHP publishing or production price update verified.
- Program manifest unchanged. No test feed or credentials packaged.
