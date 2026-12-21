# WSET v1.0.98 – Property Editor Usability Refinement

Baseline: v1.0.97 Editor Navigation & Toolbar Refinement.

- Retained the existing three-column draft editor, navigation, cards and workflow.
- Editable native suggestion lists for property type and currency; custom types and valid three-letter currencies are still accepted. Currency input is uppercased.
- Feature chips, common suggestions and custom add/remove actions (Enter or button). Features retain the existing newline-separated text format, without automatic translation. Existing pool checkbox remains independent.
- Description language rows show existing translation statuses, including manual, unverified, missing and stale; progress counts filled descriptions in enabled languages, not verified translations.
- Photo drag handles support moving images into a new order; existing arrows, role selection, main-photo selection and deletion remain. The first photo remains the main image.
- Draft selector includes reference, type, town, price and preparation status. Local save status appears next to the save button and remains dirty after a failed save.
- Styling changes in style.css are scoped to the property draft editor. Only the draft-specific event handlers in property-manager.js changed. No changes to imported property register, XML sources, core, data model, image storage, publication, templates, modules or import/export.

Validation: full Node suite: 717 tests, 558 passed, 0 failed, 159 skipped. Focused Chromium test uses actual property manager and draft renderer with mocked IPC and real Node property-draft commands: editable suggestions, feature roundtrip, translation status, drag/drop and arrow reordering, failed save, save/reopen, 1500/1200/1040 px widths and return to Nybygg. Native Windows/Electron testing and real image files not tested; screenshot uses fixture data with no photo URLs.

Version updated to 1.0.98 in package.json and renderer fallback statusbar. No deleted files.
