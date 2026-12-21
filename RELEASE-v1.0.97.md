# WSET v1.0.97 – Editor Navigation & Toolbar Refinement

Baseline: v1.0.96 Template Library Cleanup.

- Moved the existing page visibility checkbox outside the page actions menu. Home remains protected and page deletion remains in the menu.
- Added visible section visibility checkboxes, using existing section:update commands and project-scoped edit/inline commit guards. Existing property category controls, page and section reorder, and hidden-page editing remain available. Existing inspector controls are unchanged.
- Compact tree rows; muted hidden-page and section labels; retained explicit hidden indicators. Scoped editor-navigation.css is registered in the existing sorted package allowlist; global style.css remains untouched.
- Replaced preview toolbar symbols with static SVG icons and grouped device/panel buttons. Existing IDs, selection state, accessible names, keyboard shortcuts, preview mode, language and focus actions remain. The preview-mode label updates without removing the eye icon.
- No change to iframe viewport sizing, preview engine, main/preload, backend, publication, import/export, templates or modules.

Validation: Node suite 717 tests, 558 passed, 0 failed, 159 skipped. Source inventory passed. New Chromium regression harness passed using simulated IPC and iframe transport: page/section/category visibility, protected home, failed-command recovery, reorder, editor controls, five viewport sizes (1600, 1500, 1440, 1200, 1040 px). Native Windows/Electron and live-template rendering have not been tested. The screenshot uses simulated project data and an intentionally blank iframe.

Version updated to 1.0.97 in package.json and renderer fallback statusbar. No source files deleted.
