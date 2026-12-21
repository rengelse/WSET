# WSET v1.0.109 – Publication Workspace Refinement

Base: v1.0.108. Approved UI/UX changes only.

- Removed global topbar generation action and obsolete styling/bindings. Save, undo/redo and other controls remain.
- Publication workspace: three status columns, two action cards, backup/export/restore card; responsive layout. All six existing actions use existing handlers.
- Status uses `publicationStatus()` and `workspaceProjects()`; historical generation and confirmed server publication are distinct from current export readiness and live site verification. Unavailable status disables direct publication; a connected, idle server with valid export is required. Manual refresh and polling of existing server status while busy; no repeated manifest scan during transfer. Rechecks after generation and restore. Delayed responses are scoped to project and current render.
- Export dialog typography and progress appearance; progress only visible during/after export. Transfer dialog shows server context and account/webroot fields side by side. Existing guards, warnings, operations and IPC arguments remain.
- Added translations for new UI labels (English/Spanish). Profile names not translated.
- No changes to backend, transport, synchronization, ZIP, manifest, templates or modules. Earlier export readiness is not restored automatically on reopen (existing behavior). Status dates require recorded history; latest event can only indicate failure if it is a website event. A successful transfer does not establish live website availability.

Validation: Node suite and focused Chromium test with simulated IPC. See external test log. Actual Windows/Electron build, generation and live FTP/SFTP deployment not run in this release. Older browser fixtures referring to removed topbar action updated; not all historical browser scripts rerun.
