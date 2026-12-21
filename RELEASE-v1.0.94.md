# WSET v1.0.94 – Overview Dashboard Refinement

Base: v1.0.93. Scope: approved Overview UI only.

- Compact project header and metrics; remove the redundant Generate website button from the project card. The global button and Publication workspace are unchanged.
- Independent layout columns: My tasks (approximately 70% desktop width), project status, modules and follow-up, with a horizontal shortcuts row and responsive stacking. No stretched cards.
- Follow-up groups canonical issues by area, retains the exact severity, title, detail and destination (including tab) for every issue, and shows all on demand. Counts are presentation only. No validation changes.
- Tasks remain usable even if health retrieval fails. Existing task storage and logic are unchanged.
- Resume editing retains existing saved editor context. Added a project/navigation guard after async commits and explicit error reporting for the Overview button. The original reported failure could not be reproduced in mocked Chromium; Windows/Electron confirmation remains necessary.
- Node suite: 717 tests, 558 passed, 0 failed, 159 skipped. Chromium overview test: 0/13/100 issues, expand/collapse, card height/position, health failure isolation, navigation, task CRUD/filters/project isolation and three viewport sizes passed with mocked IPC. Not a real Windows/Electron test.

No changes to backend, data models, project health validator, import/export, publishing, generated sites, modules, or global CSS.
