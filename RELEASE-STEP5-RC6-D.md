# WSET v1.0.240 — STEP5 RC6-D — Synchronization & Legacy Removal

Status: implementation delivered for testing, not final approval. Baseline: RC6-C FULL SOURCE. Product and scope freeze unchanged. MAL-12 v1.0.74 STEP5 RC4 TRANSACTION unchanged; no new template, server endpoint, data schema, licensing, navigation or infrastructure. No production deployment.

## Implementation

- `designer/core/server-transports.mjs`: one shared SHA-256 transport for single-file and grouped requests. Existing authenticated SSH session and existing `sha256sum` command, groups of at most 64 paths and 16,000 command characters. Strict allowlist for canonical absolute shell paths, bounded reply, exact path and digest correspondence. Shell unavailable or unsupported reply: use existing verified fallback, never trust timestamps. No new credential or persisted server state.
- `designer/core/publication-transaction.mjs`: `remoteVerifiedDigests` verifies safe account/parent directories, file type/size and stable stat before and after grouped hashes; rejects incomplete or malformed digest maps. `designer/core/server-manager.mjs` wraps the grouped request in existing diagnostic session.
- `designer/core/property-server-register.mjs`: group first-pass XML digests per category and group second-pass inventory digests across both categories. Keep existing per-source content-addressed parse cache, operator/status/development metadata validation, actual downloaded byte verification, full inventory and ownership checks. Changes, deletion and empty server inventory remain authoritative; no timestamp-only acceptance. Remove inactive `workingFeedAction` and `pullVerifiedWorkingFeeds` mirror functions.
- `designer/core/property-url-feeds.mjs`: reuse already stored private supplier snapshot only after first current authenticated snapshot response matches complete size and SHA-256 and the supplied first chunk; otherwise verify full segmented download. Re-evaluate identity/review state even for identical bytes. Do not rewrite identical private supplier snapshot. Remove `mirrorServerApproved` and optional approved-file mirror branches in settings changes and single/bulk approvals. One server approval path; no post-approval local published mirror.
- `designer/main.cjs`: use scoped private snapshot reuse for explicit server-feed pull. Remove unused `publishQueueFiles` helper, redundant mirror arguments and obsolete comments. `designer/ui/property-manager.js`: remove obsolete mirror warning field, retain refresh warnings. No visual redesign.
- Existing local authoring/drafts, explicit local-file view, legacy import/export compatibility, private supplier snapshots/reviews, verified read cache, temporary write workspaces and all existing user files remain. No deletion/migration of existing XML or project files. Local compatibility functions in property-store/property-sync and old server API retained where other workflows use them. No new parallel register or cache.

## Tests

Node v22.16.0. Full command: `node --test --test-concurrency=8 tests/*.test.mjs` (236 test files). Full exit 1 from existing failures. Raw logs `qa-logs/step5-rc6-d/`.

| Check | RC6-C | RC6-D |
|---|---:|---:|
| Total | 1394 | 1400 |
| Passed | 1042 | 1048 |
| Failed | 92 | 92 |
| Skipped | 260 | 260 |
| Cancelled | 0 | 0 |

Exact multiset of 92 failed test names unchanged. Focused suite: 121 passed, no failures/skips. Six new tests: four in `tests/rc5d-incremental-property.test.mjs`, two in `tests/property-url-feeds-v1.0.201.test.mjs`. Three earlier mirror-related tests updated to exercise actual verified server refresh, strict working-file guard and server approval with local files unchanged; existing bulk approval expectation updated to forbid extra approved-status mirror request. Test counts retained, no previously failing tests changed. Initial focused run (105/105) and final focused run (121/121) included. Intermediate assertion regex corrected to recognize either legitimate race rejection message. Syntax checks 12/12. Two actual Chromium renderer tests with mocked IPC passed: queue filtering/paging/refresh and server browse during transfer. MAL-12 unchanged, so previous template baseline results (215 pass, zero fail, 2 skip) are not a new run.

### Measured operation counts (simulated authenticated server, actual WSET reader)

20 XML sources (10 in each category), small valid XML and warm process-local parse cache:
- 40 individual XML digest requests (two passes) reduced to three grouped requests (10 + 10 + 20), 92.5% fewer XML digest requests. This is not a measurement of total SFTP calls, wall time or server CPU. Metadata and safety checks still use separate calls.
- Cold read downloads 20 XML files; unchanged warm read downloads 0; changing one file at unchanged size and restored mtime downloads exactly 1. Final digest verifies all 20; no timestamp shortcut.
- Incomplete digest map, symlink and change during final verification rejected. Existing full byte-stream fallback tested; no lost records.
- Mocked real SSH client interface checks 65 paths split into 2 commands, shell-injection path rejection, malformed response rejection/fallback.
- 1,200,000-byte supplier snapshot: unchanged 1 request vs 3 for changed or wrong cached data; inconsistent first chunk rejected. First chunk still transferred; no conditional server endpoint needed. Identical private snapshot retains filesystem mtime; classification still runs.

## Acceptance limitations / RC6-E gates

- This is source-level incremental XML transfer, not a record-level delta protocol or persistent server revision index. Full digest scan/verification still required. Existing process-local cache is bounded (64 entries / 64 MiB); after restart, cache eviction or large files, unchanged XML may also need transfer. SFTP-only (no usable SSH sha256sum) still reads complete XML bytes for verification. No live-host latency/scale measurement. No claim that grouped digest reads resolve every concurrent write/recovery scenario.
- All pre-existing local user files and intentional authoring/compatibility paths retained; no guarantee that every historical code path in the product has been removed. The server remains the sole authoritative published register; read cache is not a writable local register.
- Preflight: Node 22.16.0 below declared >=22.23.4; PHP 8.4.24 missing DOM, XMLReader, curl; no package-lock.json. RC6-B real PHP/XML/SSH or HTTPS activation and recovery, RC6-C real concurrent operation behavior, practical Windows/Electron and live webhotel verification all remain open. No access to user's test webhotel or Windows here. 92 failures and 260 skipped tests remain unresolved. No production release or FINAL. RC6-E is the next existing step, not a scope extension.
