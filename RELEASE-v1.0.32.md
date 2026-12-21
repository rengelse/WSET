# WSET v1.0.32 – Settings & UI Consistency

## Improvements
- Consolidated website settings into a single vertical category navigation and a dedicated content area.
- Removed the duplicate contact summary, permanent logo/favicon sidebar and redundant settings save button. The existing topbar Save action remains authoritative.
- Moved website setup checks to Overview; retained existing project validation.
- Retained all nine settings categories and their editing commands; renamed AI-chat to Smart Assistant.
- Standardised the collapsed dimensions and action alignment of installed and archived module cards. Selected program version remains available in Details and More; expanded details can grow naturally.
- Added a common WSET-styled confirmation dialog and a main-process confirmation broker for asynchronous confirmation requests, including archived module deletion. Existing reference validation and recycle-bin operations remain unchanged.
- Preserved native file/folder selection, early workspace startup and synchronous close confirmations. Unrelated legacy renderer confirmation calls remain outside this scoped cleanup.

## Quality assurance
- 418 regression tests: 402 passed, 0 failed, 16 skipped.
- Three new confirmation broker tests passed.
- 135 JavaScript runtime files passed syntax checks.
- 165 application manifest entries verified.
- Chromium tests covered all nine website settings categories, topbar save, setup checks, equal module card sizes, explicit deletion and cancellation. Electron IPC was simulated; settings operations used actual core commands.

## Scope and limitations
No changes to distributed templates, Smart Assistant, Translation Engine, project data schema or publication engine. Actual Windows/Electron IPC, recycle-bin and installer acceptance remain to be verified. Existing skipped-test requirements remain open. No additional module packages are required.

## Build
`npm install` then `npm run dist`.
GitHub tag: `v1.0.32`.
