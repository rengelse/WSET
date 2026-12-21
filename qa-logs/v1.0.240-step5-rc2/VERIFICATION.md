# WSET Editor v1.0.240 – STEP5 RC2

Status: targeted release candidate. Baseline: WSET v1.0.240 STEP5 RC full source. MAL-12 v1.0.74 STEP5 RC remains unchanged.

## Problem and changes
- Old cache with a different local profile ID and no verified target key was rejected by `rebindRegisterTarget` before the existing recovery branch could run. RC2 distinguishes this case from a cryptographically known target mismatch.
- Existing stable/legacy cryptographic target keys still migrate without confirmation. For a missing key and changed local profile ID, only the same canonical account and webroot, with matching configured/server import targets, enter explicit confirmation. The authenticated SFTP profile, verified SSH fingerprint, host, user, port and folders are shown. Register inventory is freshly read; zero is valid. If directories are missing, the existing guarded repair mechanism remains available. No website ownership manifest is created or overwritten by recovery. Recheck binding and mapping after dialog. A different known target is not silently adopted; explicit existing reconnect is a separate action.
- Only the existing `feeds.configure` right may authorize new binding. License and project access are checked again after confirmation. Cancel leaves old binding intact and no approvals are published. Once a fresh read succeeds, cache the stable binding and continue the requested operation. A second approval does not prompt again for that target.
- Old unbound cache is no longer a verified server copy; no fresh-cache shortcut based solely on a profile ID. Do not use old working-file baseline across a change of binding or mapping. Keep conflicting local files unchanged. Offline preview uses only bound cache.
- Settings shows existing reconnect and repair controls regardless of the particular error text. Import queue exposes the actual register error, clears stale selections/rows after a failed refresh, and offers `Bekreft servermål` for the relevant recovery errors to users with `feeds.configure`. Existing manual repair uses the same migration path; manual target-folder changes remain separately administrator-approved. No new right, server, template, or program version number.

## Verification
| Test run | Pass | Fail | Skip |
| --- | ---: | ---: | ---: |
| Focused tests (final) | 123 | 0 | 0 |
| Broad STEP5 RC baseline | 963 | 93 | 260 |
| Broad STEP5 RC2 | 974 | 93 | 260 |

Failure names compared as multisets: identical. Four modified JS/MJS/CJS files pass `node --check`. Eleven new tests cover missing key, empty registry, real XML write via simulated SFTP, price update, cancellation, no manifest, silent verified migration, incorrect target/mapping, ownership change during dialog, missing directory repair, working baseline conflict, and actual main-context function execution with simulated authenticated deployment and confirmation. Native Electron IPC/dialog and real webhost are not exercised. Full logs are under `qa-logs/v1.0.240-step5-rc2/`.

## Practical acceptance
1. Install WSET from the RC2 source using the normal build procedure; retain project and existing MAL-12 STEP5 RC.
2. Connect the intended SFTP profile under Server / FTP and open Importkø. If prompted, confirm the exact host, SSH fingerprint and folders once. If queue is blocked, select `Bekreft servermål` in the error panel, then verify the queue again. The prompt requires existing XML/feed configuration permission.
3. Verify that an empty server returns zero in Eiendomsregister. Select a small test property and use Godkjenn og publiser; verify server XML and public display, then approve an update. A second operation on the same verified target should not require a new target confirmation.
4. Do not change target folders or discard local files as a workaround. If a known target differs, investigate server identity; do not blindly reconnect. Local working-file conflicts remain protected and must be resolved separately.

## Remaining gates
No real Windows/Electron build or live webhotel access in this environment. Node v22.16.0 remains below package engine minimum v22.23.4; dependency-related and other existing failures remain unclassified. Previous PHP/MAL-12 and other STEP5 RC verification gates remain open, including PHP parity/batch processing and live publishing. This targeted RC2 does not make the entire release FINAL. No PHP/template modification is required for the reported legacy binding error.
