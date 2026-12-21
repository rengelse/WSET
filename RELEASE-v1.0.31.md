# WSET v1.0.31 – Module Archive, Startup & FTP Navigation

## Improvements
- Added deletion of individually selected archived module versions for both supported module scopes, with explicit confirmation and OS recycle-bin integration.
- Protected versions still referenced by saved or archived websites, the current editor state, undo/redo snapshots, or the selected application-module configuration. An incomplete project inventory blocks website-module deletion.
- Validated the exact installed version and filesystem path before recycling. No permanent filesystem deletion fallback is used for module content. Registry receipts and retirement markers are removed after successful recycling; historical legacy defaults are never redirected silently.
- All launches, including launches after application updates, now start at My Websites with no automatically opened project. Recent projects and per-project editing context remain available when the user opens a project.
- Server / FTP defaults to the active project root, or the workspace Projects directory without an active project. A new project session clears previous local navigation history. Manually selected local directories remain within the same session, including when connecting to a server. The existing profile data and remote start directory remain unchanged.

## Quality assurance
- 415 regression tests: 399 passed, 0 failed, 16 skipped.
- All six new targeted core tests passed.
- Chromium UI test passed: startup, exact archived-version selection, local navigation within a session, connect with a stale profile path and A–B–A project switching.
- 133 JavaScript runtime files passed syntax validation; all 163 installer manifest files exist.

## Limitations
- Windows Electron IPC, native recycle-bin operation and installation/restart have not been exercised on Windows. Core deletion tests use a temporary folder as the recycle-bin adapter; UI tests use simulated IPC.
- Source ZIP archives, models, global preferences and other module versions are retained. Original ZIPs still placed in the workspace module folder may appear as importable archives; this is not automatic reinstallation. Deleted versions can be imported again from their original ZIP. External backups and project archives outside the registered workspace are not searched for dependencies.
- Profile-local start paths are retained for compatibility, but do not override the current local browser directory on connection. Existing remote connection and publishing logic are unchanged.
- Existing skipped tests concern native Sharp and unavailable historical project/module/publication fixtures. The previous production acceptance limitations remain.
- No changes to website templates, Smart Assistant or Translation Engine.
