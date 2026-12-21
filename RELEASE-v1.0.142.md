# WSET 1.0.142 — Publication Integrity & Regression Recovery

Development candidate, based on frozen WSET 1.0.141. Implements targeted corrections from audit parts 1–4. No template or external module changes. Not approved for production. The audit is not closed.

## Audit disposition

| ID | Changes and verification | Remaining limitation |
|---|---|---|
| F01 | Token-based footer comparison accepts insignificant tag whitespace; prior failing protected archive passes 111 page checks. | Actual user publication not available. |
| F02 | Preserve meaningful text, compare navigation, validate active assets and reject duplicate active CSS/JS. | No full HTML5 browser parser or computed-style guarantee. |
| F03 | Version directly linked root-relative CSS/JS/MJS under /assets, rather than fixed filename list. | Explicit non-WSET queries, transitive dependencies and other resource classes not universally covered. Query versions are not immutable filenames. |
| F04 | Include template flag SVGs in source integrity/update ownership. | Full asset ownership classification still open. |
| F05 | Preserve original tests; add native transaction and audit recovery tests, fix five previously failing HTTP areas. Two old tests adjusted for intended validation and idempotency. | Full suite still fails 62 cases; historical test requirements need individual disposition. |
| F06 | Remove duplicate translation keys without changing effective values. | Full translation UI not tested. |
| F07 | Add explicit separate rental catalogue transfer in existing publication workspace, validate local private catalogue, transfer JSON manifest last. Six listings and 29 images verified in plan. | No new booking or rental editor; no actual remote transfer/host integration tested. Existing remote images are retained. |
| F08 | Serve existing static assets and media before binding page renderer. | Renderer-dependent routes still require binding; real Electron not tested. |
| F09 | Register Furniture and Rentals publication events. | Actual remote completion not tested. |
| F10 | Reject conflicting package and template versions. | No global registry of every historical release. |
| F11 | Check resource reference parity against original document and protection mapping, including protected files. | Sample archive verified, not complete current signed module execution; external and transitive dependencies not proven. |
| F12 | Clarify manual Analytics publication/private configuration workflow in UI. | No full Analytics server/module integration; documentation/UX mitigation only. |
| F13 | Align ZIP writer with reader on case/path conflicts and directory data. | Windows restore not exercised. |
| F14 | Add register revision checks, lock, staged write, backup and owned feed synchronization. | Cross-process behavior of non-cooperating external writers and Windows not certified. |
| F15 | Reject register writes exceeding reader's 8 MiB limit. | Full UI boundary test not performed. |
| F16 | Ignore commented-out resource tags in active asset validation. | Not a full browser DOM parser. |
| F17 | Recognize equivalent active resource tags regardless of attribute order; reject duplicate resources at final check. | Runtime duplication by arbitrary scripts not covered. |
| F18 | Handle PHP heredoc in tokenizer and fail when expected page lacks usable head. | No general PHP interpreter; test cases and actual template sample only. |
| F19 | Check safe root and existing report path before writing. | No proof against arbitrary concurrent filesystem mutation. |
| R01 | Existing remote staging, checksums, lock, rollback and maintenance warning retained. | Per-file activation is NOT atomic for a live website; not corrected. |
| R02 | Prevent older Analytics verification from overwriting newer result in same process. | Cross-process status coordination not verified. |

## Test results

Node 22.16.0 on Linux (below declared minimum 22.23.4).
- Complete default suite: 678 registered, 466 passed, 62 failed, 150 skipped. Previous v1.0.141: 645 registered, 449 passed, 67 failed, 129 skipped. Test counts change as new cases and formerly unreachable cases are included; no equivalence claim.
- Targeted audit recovery and native transaction tests with MAL-12 1.0.56, prior protected/public archives and rental demo: 33 total, 23 passed, 10 skipped (other template fixtures unavailable). Twelve audit recovery tests and eleven transaction tests passed.
- Source package inventory passed. Actual old failing protected publication: 111 layout documents pass. Protected resource check passed on previous audit archive with corresponding report.
- Actual full Astro/Electron/QuickJS/Windows, real SFTP/FTPS, all current signed modules and web host not tested. No production approval.

## Rental workflow

The existing publication workspace offers separate Rentals transfer when rental page is enabled. Source is the local project's project/property-feeds/Rentals directory, containing exactly one rentals.json or rentals.xml and the corresponding images tree. Uses secure SFTP/FTPS; destination is the private storage/imports/Property/Rentals folder. Explicitly confirms snapshot replacement; no deletion of prior images. Maintenance is still required during transfer. No booking or new editor workspace.

## Next audit

Review each remaining failing/skipped test and actual runtime paths; review residual ownership, immutable deployment, manual Analytics provisioning, and protected resource completeness. Do not suppress the remaining failures or restore the old renderer to obtain green tests. Use a copy of the project for validation.
