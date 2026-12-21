# WSET v1.0.43 – Workspace & Connection Reliability

## Improvements
- Moved Statistics into the Websites workspace as a fourth tab, using the shared Websites header and full-width top-aligned layout. The tab is available without an active site and displays an appropriate empty state when analytics is disabled.
- Introduced an operation lifecycle registry and a status bar indicator showing active operation names, elapsed time and cancellation support. File transfers additionally display processed queue items.
- Added a shared WSET-style shutdown confirmation with wait, cancel supported operations and close, or return to WSET. Critical writes are never forcibly killed. The waiting-for-shutdown state can be abandoned through the operation panel. Unsaved project changes are handled separately; the existing property draft unload guard is preserved.
- Made analytics HTTP synchronization abortable, including when leaving its workspace. In-flight cancellation is tied to the specific request, and previously cached data is preserved when a request fails or is cancelled before the database commit.
- Added safe cancellation of existing server transfer/publication jobs and active translation model downloads through the central operation panel, using their existing cancellation APIs.
- Added a missing-password prompt to both Connect and Test connection, with explicit opt-in secure storage. Credentials are persisted only following successful authentication and listing of the configured remote root; unchecked credentials remain in session memory. SSH authentication methods, host-key verification and FTPS TLS verification are unchanged.
- Added Norwegian network/authentication diagnostics and removed raw Electron IPC error wrappers in the affected UI.
- Retained the v1.0.42 FTP parallelization and incremental synchronization implementation.

## Quality assurance
- Broad regression run: 482 tests, 466 passed, 1 failed, 15 skipped. The failed historical integration test received Smart Assistant 2.0.0 while explicitly requiring 1.8.1-module.2. The required historical archive is not available. Retest without the incorrect fixture: all four historical integration tests skipped. No other failures in the broad run.
- The broad run began before final shutdown coordinator refactoring. Final targeted suite: 24 passed, 0 failed (7 new lifecycle/credential tests plus 17 previous FTP/server tests).
- Final compatibility subset: 45 passed, 0 failed, 14 skipped (optional archive inputs not supplied for this subset).
- Actual WSET UI tested in Chromium with simulated Electron IPC: Statistics tab and layout, navigation cancellation, operation panel, WSET shutdown confirmation, missing password prompt for both test and connect, remember-password choice and cancellation.
- 149 JavaScript runtime files syntax checked; 180 installation manifest paths verified.

## Limitations
Windows/Electron window close and native secure storage, actual HTTPS and real FTP/SFTP connections remain to be verified. Non-cancellable critical operations are not force-killed. Cancelling an analytics request after its validated report was committed does not roll that committed report back. A missing or incorrect password is handled without introducing new authentication protocols; password prompts are for password-based profiles with no stored/session password, not for key-only profiles. The release improves diagnostics but does not resolve web hosting configuration, DNS or certificate errors on an unknown server. No change to website templates, Website Analytics, Smart Assistant, Translation Engine or generated publication contracts.
