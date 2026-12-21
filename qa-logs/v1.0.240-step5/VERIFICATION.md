# WSET v1.0.240 / MAL-12 v1.0.74 — STEP5 RC

Status: RC, not a production-approved release. STEP4 RC archives used as baseline; versions and template ID unchanged.

## Changes
- Authoritative server-only register projection. No local XML fallback; offline cache is read-only in the property workspace. Require fresh server for direct edit, marking, project changes, archive and migration. Empty verified inventory is valid.
- Move legacy unregistered New XML into private queue with explicit confirmation, verified server inventory and identity check, backup of exact original, and deletion of local original only after staging. Legacy New XML excluded from WSET's ordinary SFTP publication plan. No automatic migration/publication.
- Physical supplier XML imports use the same private queue, with explicit New/Existing category; own Existing XML imports retained, with New blocked. Own imported Existing rows shown separately as local working copies, with per-row safe deletion only when the file is absent on verified server; backup original and preserve remaining XML bytes. Last row removal removes local source file. Manual drafts retain existing handling.
- Queue toolbar moved above list; approve-only uses private local staged decision, publish is explicit; delete queue entry can return on later import; rejected entries can be restored (server operation implemented, PHP runtime not verified). Server-side review clearing uses existing transaction mechanism.
- Archive listings through guarded existing SFTP transaction, operator status archived; supplier source ID and original XML preserved. Public PHP catalogue excludes non-published operator status. Filter archived rows from WSET register; direct supplier queue identity retains tombstone. No physical server XML purge. Selection limited to current register page (up to 200 rows); in grid select one via detail. Project delete detaches current members explicitly and removes group metadata; does not delete images or units.
- Existing rights, no new server, no new template ID.

## Test results
| Run | Pass | Fail | Skip |
| --- | ---: | ---: | ---: |
| WSET targeted final (focus-final2.tap) | 161 | 0 | 0 |
| WSET broad STEP4 | 959 | 93 | 260 |
| WSET broad STEP5 (broad-final.tap) | 963 | 93 | 260 |
| MAL targeted | 13 | 0 | 0 |
| MAL broad STEP5 | 214 | 1 | 2 |
| PHP server files lint | 27 | 0 | 0 |

WSET failure names compared as multisets: no new failure names. Two earlier tests intentionally changed their old assumptions about legacy New direct publication: the original guard now rejects raw New direct publication, while the baseline conflict check uses a managed URL filename to retain the same stale-write test. Earlier intermediate test runs retained in logs for transparency. Four newly added executable tests cover archive on simulated SFTP including stale revision, private file queue approval/dismiss/reimport, migration backup and conflict, local Existing deletion and exact preservation. WSET template validator passed actual template archive, ID property.mediterranean-essence, version 1.0.74. ZIP CRC checked. No live webhotel/Windows visual test.

## Outstanding / limits
- 93 existing WSET failures and 1 existing MAL failure (PHP empty catalogue test) remain. Node 22.16.0 is below package engine minimum 22.23.4; dependencies not fully installed. No claim that all failures are environmental.
- PHP DOM, XMLReader, curl and PDO SQLite unavailable; full PHP XML parity, batch approval, new review clearing and analytics live integration not executed. Existing first-time PHP setup remains. Actual Windows install, physical two-PC sync, real FTP/HTTPS integration and visual verification not completed.
- The new deletion is logical (retains private original and operator tombstone); no physical purge or server tombstone restoration UI. New imports with changed source identities require identity review; never assume suppression across arbitrary different IDs. Existing group deletion code not directly exercised by dedicated new scenario. Imported own XML supports single-row deletion; full editing and bulk deletion of imported own rows remain open. Own raw XML deletion is deliberately blocked if its file exists on server; published rows must be archived from server register. Existing manual-draft controls retained.
- Legacy migration requires valid supported feed with matching category and unique server identity; previous file source path influences file identity; file sources do not auto poll. No automatic transfer of the user's 16 rows performed in this environment. Legacy ZIP/manual FTP outside WSET may still contain raw XML; do not use for deployment until migrated. Ordinary WSET publication excludes raw legacy New XML; old server data retained.
- Approve-only stores a private local queue decision, not a shared server approval. Changed-draft and single-item legacy IPC publication path still require follow-up verification; standard bulk buttons are the intended path. The UI has not been rendered in native Electron. Export button removed from server tab because existing export implementation reads local working files; actual server-only export remains open. Existing XML export under Egne boliger still uses local Existing XML files.
- Full release approval remains blocked. Do not deploy to production until gates passed.

## Acceptance check on separate test project
1. Connect Server / FTP to known empty server, press Oppdater register; expect zero. Disconnect; no local fallback; if a verified server copy exists, mark read-only.
2. Open Importkø, find earlier New files, choose Flytt til importkø, check counts, backup and empty server. Verify no duplicate sources. Approve one without publish: no server listing. Explicit approve-and-publish one: verify exact server listing and public site, refresh second PC.
3. Reject a supplier entry, refresh feed, confirm it remains rejected. Restore to queue. Delete a pending entry; verify it can return after next supplier import.
4. Archive one or several published entries and refresh feed; check public disappearance and preserved original XML. Delete a project group; check units remain.
5. Import own Existing XML, verify own tab only; remove unpublished row, confirm backup and unchanged others. Attempt importing New via own tab; expect rejection.
6. Verify no change to furniture/Analytics, design, licenses, export/import of project, Windows build and real webhotel transaction recovery.
