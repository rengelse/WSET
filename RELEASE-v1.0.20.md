# WSET v1.0.20 – Project Integrity & Recovery

Third stabilisation phase. Based on the supplied WSET v1.0.19 FULL SOURCE. No changes to the distributed templates or Smart Assistant.

## Audit scope and changes

- **015 – Export integrity:** `project-integrity.mjs` creates a deterministic SHA-256 inventory of project build inputs and selected module files, including physical media, local XML feeds, renderer/source and server code. The generator compares input digests before and after building; direct publication and its readiness check also validate the generated ZIP digests. A changed or missing archive, changed source file, changed media or module invalidates the in-session export. Generated output, dependencies, internal transaction files and template gallery images are excluded. Publication events now store a separate project-input digest; previous model-only events are reported as unknown if no model change can be demonstrated. The dashboard continues to distinguish local publication records from a live server verification.
- **018 – Backup and recovery:** Create a versioned, checksum-manifest editable project ZIP under `Backups/<project-id>/Recovery` from Mine nettsteder → Mer → Opprett sikkerhetskopi. Restore a selected backup from Mine nettsteder → Gjenopprett backup. Restore verifies every listed byte count and SHA-256 hash, validates the project and template, stages it invisibly, and creates a new project with a separate identity. Existing projects and backups are not overwritten. A backup covers the editable project archive contract (model, source, public assets, originals, local property feeds and draft images). Credentials, independently installed modules, build dependencies, previous backups and local administrative identity/history are not included. Backups are retained; no automatic retention deletion is performed.
- **018 – Interrupted saves:** A durable intent journal records the previous and intended managed XML projection and saved JSON revisions. Recovery rolls back the managed feed when the old model remains, or accepts a consistent committed revision. Unexpected external changes block automatic recovery. Generated property images are staged and published atomically rather than exposed while being written. A new explicit Reparer avbrutt lagring action on a closed project checks the lock owner; a live/unknown PID is never released. Known dead-process locks can be recovered. The existing per-project lock and revision checks remain in force.
- **Media recovery:** Mine nettsteder → Mer → Rydd ubrukte bildevarianter. Only closed projects, and only WSET-generated photo derivatives without recognised references in current model, textual project sources or saved JSON revision history. A new editable project backup is mandatory before the confirmed move to `Backups/<project-id>/Quarantine/<operation-id>`. Originals, videos and template images are retained; no permanent deletion. Failed moves attempt rollback. Dynamically constructed references in arbitrary custom code cannot be proven absent; use the backup if recovery is needed.
- **021 – Archive integrity:** One bounded ZIP parser now serves editable and deployment archives, with separate namespace policy for deployment validation. Input file size is checked before allocation; counts, per-entry and aggregate expansion limits, CRC, local/central metadata, overlapping ranges, path collisions and file types are validated. Library imports use bounded reading. Existing namespace and module policies remain. Imports use hidden staging directories and validate before activation.
- **025 – Project presentation:** The project card intentionally remains a labelled saved front-page image, not a website screenshot. Full content status is refreshed on explicit dashboard load, while template-only background polling does not repeatedly hash project media. No global UI/CSS redesign.

## Verification and boundaries

The new tests run against the ten supplied template ZIPs and cover backup/restore round-trips, media and XML bytes, independent project copies, corrupted backup checksums, ZIP size/CRC validation, export invalidation including altered archives, quarantine and managed feed journal recovery, including live vs dead process locks.

Node runtime in the test environment: 22.16.0, below the declared minimum 22.23.4. Windows Electron UI, installer and actual power-loss behaviour have not been exercised. Hard-link operations used for safe no-overwrite file publication require a supporting filesystem (e.g. NTFS); unsupported filesystems fail rather than overwrite existing data. Recovery is scoped to the managed model/XML save, not a general multi-file filesystem transaction. Stale temporary files and orphan images may remain following hard termination. Unknown or corrupted lock/journal files require manual investigation or restore from a backup. The ZIP parser remains memory-bounded, not a streaming decompression implementation (512 MiB archive, 65 MiB file, 1 GiB aggregate, 12,000 entries). Large projects exceeding these limits cannot be backed up in one editable ZIP. Actual Astro builds and remote server acceptance are not verified; atomic multi-archive output and remote rollback remain Phase 5 work. Full runtime dependency verification remains Phase 7. Cover is not a generated visual screenshot.

## Build / release

```powershell
npm install
npm run dist
```

Tag: `v1.0.20`  
Release title: `WSET v1.0.20 – Project Integrity & Recovery`

Upload the generated WSET-Setup-1.0.20.exe, WSET-Setup-1.0.20.exe.blockmap and latest.yml to the normal GitHub Release only after Windows acceptance. No GitHub Actions or automatic publication changes.

## Final test results

- 329 regression tests: 313 passed, 0 failed, 16 skipped.
- 16/16 new integrity and recovery tests passed, including all ten actual template archives.
- 120/120 JavaScript runtime source files passed syntax validation.
- The Windows packaging allowlist test passed. No original source package files were removed.
