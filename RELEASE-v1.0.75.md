# WSET v1.0.75 – Workspace Bootstrap & Safe Recovery

**Base:** WSET v1.0.74. Focused fix for startup failure after a deleted workspace folder.

## Root cause

WSET persists the selected working directory in `wset-workspace-location.json` under the Electron user-data directory. If the chosen directory (for example `C:\Users\<user>\Documents\WSET`) was later removed, the existing pointer was still valid but the workspace identity file `Settings/workspace.json` was missing. WSET v1.0.74 stopped before opening the user interface with `Arbeidsområdet er ikke tilgjengelig`.

## Behavior in v1.0.75

- At **application startup**, recreate the workspace if the saved workspace folder is **missing entirely or exists but is empty**. Recreate the necessary `Projects`, `Templates`, `Modules`, `Backups`, `Exports`, `Archive`, `Settings` and `System` subdirectories, including their nested registry/cache/temp/log folders.
- Write a fresh identity file with a new UUID using exclusive file creation. Preserve the existing workspace-location pointer.
- Preserve existing workspace files, settings, images and projects verbatim. If only a subdirectory is missing, recreate that directory without overwriting the existing marker or other files.
- If the workspace directory still contains files but its identity file is missing or invalid, **stop with an explicit protective error**. Never invent a new identity on top of unknown data.
- If the parent folder is unavailable (for example, a disconnected drive or missing/redirected Documents folder), **do not create a parallel empty tree**. Show a useful error.
- Show a one-time warning after safe recreation: a recreated empty workspace **does not recover deleted projects or media**. Restore those separately from backups if required.
- Keep the existing first-install/migration behavior and legacy conflict handling. **No files are overwritten as part of this fix.**

## Verification

- Six targeted tests: deleted workspace + stale pointer, idempotent reopening, preserve existing projects and marker, missing subfolders, nonempty workspace without marker, malformed marker, absent parent. (One test covers more than one case.)
- Full WSET Node.js regression: **499 pass / 0 fail / 155 skipped (654 total)**.
- The 11 website template ZIPs and furniture/media/export code do not change in this release.

## Upgrade

Use the **FULL SOURCE** archive for a complete source tree or the **SOURCE PATCH** applied to the WSET v1.0.74 source tree. Build/run WSET with its normal Electron procedure. This is **source code, not an already-built Windows installer**.

**Not verified:** Executing the packaged Windows installer on the user's machine and actual Windows startup. This needs one local acceptance test: delete/rename an empty workspace folder, start WSET, confirm the workspace structure was created and that no existing content was replaced.
