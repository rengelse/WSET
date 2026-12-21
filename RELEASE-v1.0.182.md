# WSET v1.0.182 – Server Default Directory & SMTP Connection Synchronization

Baseline: WSET v1.0.181 FULL SOURCE. No MAL-12 changes.

## Changes
- Server / FTP → Tilkoblinger → Rediger: the existing external start directory is clearly labeled Standard servermappe. The same existing navigation behavior and per-profile persistence are retained. Enter an absolute remote path; it is opened when connecting. Navigation after login is independent.
- Add optional, separate accountRoot and webRoot to the local server profile. Existing profiles, credentials and transfers remain valid. SMTP repair now requires an explicitly configured account directory and public web root. An existing profile can be edited after disconnecting. No automatic migration guesses a private deployment destination from the browser start directory.
- Contact settings read the exact serverStatus API used by Server / FTP, refresh every 1.5 seconds while the contact panel is active, and support manual refresh. Live HTTPS verification is independent. Disconnected, unavailable status, insecure FTP, busy, incomplete profile and ready states are distinguished. Profile name and protocol are displayed; the SMTP target is read-only and inherited from the active profile.
- SMTP repair validates the selected profile, checks the target against its configuration, resolves a root placeholder through the existing server resolution logic where applicable, and retains the existing secure protocol, SSH fingerprint, canonical directory, deployed dependencies, ownership and transaction checks. No changes to normal transfer, publication planning, SMTP authentication or the website template. The full website publication workflow retains its own destination selection.

## Example (Alwaysdata; verify actual directories)
Disconnect; edit profile cbpms: Standard servermappe `/home/cbpms`, Kontomappe utenfor webrot `/home/cbpms`, Offentlig webrot `www`. Save, reconnect and open Contact settings. For an FTP-chrooted account, `/` may be the account root, but it must be explicitly configured and pass the existing server and ownership checks. SMTP repair requires an existing managed website and complete deployed contact runtime.

## QA
- 51/51 targeted Node tests passed: server manager, publication, SMTP, contact deployment and packaging startup.
- Additional regression tests: 37 passed, 2 failed, 8 skipped. The same two Analytics handler failures (`publicationRoots is not a function`) were reproduced in original v1.0.181 and were not changed. Skipped tests require unavailable fixtures or server/runtime prerequisites.
- Chromium browser tests: contact settings and server workspace both passed (simulated IPC). Contact test covers busy, FTP, missing explicit target, status failure, failed HTTPS verification, disconnect/reconnect and manual refresh. Server test covers profile settings and normal file operations.
- Source inventory and Electron Builder configuration loaded successfully; no change to packaging security rules.
- Node 22.16.0 was available, below the package minimum 22.23.4. Actual Windows installer, live SFTP/FTPS and SMTP delivery were not tested. Directory entry is manual; no new remote folder picker. No real server changes were performed.
