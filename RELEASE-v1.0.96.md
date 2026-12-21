# WSET v1.0.96 – Template Library Cleanup

Baseline: v1.0.95 Unified Project Dashboard.

- Removed the template rollback button, renderer dialog, UI callback and outdated compatibility advice. The compatibility report, candidate preview, template switch/update and cancellation are unchanged. Backend rollback, recovery and backup routines remain untouched under the UI-only scope. The shared compatibility CSS is still in use and is unchanged.
- Fresh application startup always opens Oversikt without a selected project, even with recent-project history. The recent-project registry is preserved. Use Mine nettsteder to select a project explicitly; selecting a project stays in Oversikt. The explicit Åpne prosjekt action opens the editor. Existing backend state is honored on renderer reload, avoiding desynchronization or data loss.
- Updated package and visible statusbar version to 1.0.96.

Validation: Node suite 717 tests: 558 passed, 0 failed, 159 skipped. Chromium with simulated IPC: gallery, compatibility preview/commit/cancellation, absence of rollback UI, empty startup with and without recent history, explicit selection, cancelled switch, editor opening, modal and project deletion passed. Full native Windows/Electron testing is not performed.

No backend, preload, import/export, publication, templates, modules, or CSS changes.
