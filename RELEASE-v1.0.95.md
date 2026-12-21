# WSET v1.0.95 – Unified Project Dashboard

Base: v1.0.94. Approved UI scope: project library modal and unified Overview.

- The Overview tab retains the v1.0.94 dashboard layout, tasks and grouped control points. Its project card includes the active template name and version, the number of non-archived projects, an explicit Open project action, and the existing Validate project action.
- The separate My websites tab is removed. Its existing project dashboard component is mounted in a native dialog with an independent scroll area. Existing card/list view, filters, search, pagination, cover image loading, project details, lifecycle, archiving, deletion, backup, template-update and import/export actions are reused.
- Select project uses the existing authorized openRecent route and project activation lifecycle, stays on Overview, and closes the dialog only after a successful selection. Cancelling a switch keeps the dialog and existing project. Explicit Open project resumes the existing editor context.
- Startup uses the already active project, otherwise the most recent registered non-archived website if available. If no website can be selected, Overview exposes the project picker. Content-only register startup retains its existing behavior.
- Analytics remains dynamically registered. UI language translations for new labels are included.
- The backend, preload, IPC contracts, model/schema, publication, imports, exports, modules and site templates are unchanged. CSS is local to the two dashboard stylesheets.

## Verification
- Chromium with mocked Electron IPC: no-history startup, recent-project startup, project cards and template metadata, nested project-details dialog, cancelled/successful selection, project-specific task isolation, explicit editor navigation, Analytics tab, Escape, minimum window, active-project deletion. Standalone project deletion browser test also passed.
- Existing Node test suite and targeted regression tests were run. The full suite includes skipped tests when optional assets/services are absent.
- Native Windows/Electron and real production project data have not been tested. Some historical browser scripts still target the removed My websites tab or assume the previous startup workflow; the new browser regression test targets the approved workflow directly. Actual filesystem import/export was not exercised by the new mock-IPC browser test.
