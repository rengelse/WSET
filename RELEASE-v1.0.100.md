# WSET v1.0.100 – Furniture Editor Workspace Refinement

Based on v1.0.99. Approved three-column furniture editor, aligned with Nye annonser. The furniture register is unchanged.

## Changes
- Eleven navigation sections, including separate price, audience, descriptions, delivery, FAQ and visibility pages. Existing fields and catalog commands retained.
- Per-language description navigation, field-based completeness across active project languages, original language selector, translate missing / translate all using existing `api.translateContent`. Translates existing localized package, highlight, room, product, option, delivery and FAQ fields; leaves existing nonempty translations alone in missing mode. Overwrite requires confirmation. Stops on errors, retaining completed fields.
- Source language defaults to project language on reopening; source selection is editor-session only. Existing furniture schema has no persisted per-field translation fingerprints, so populated fields are marked for review, not verified or automatically marked stale after reopening.
- Live package summary and dirty indicator, previous/next, hide/show summary. Room/product table defaults to wide editing, with room selector above table. Existing product/image/FAQ/reference data and actions retained.
- Save stays in editor, using returned persisted package identity. As before, use global Save project to persist the project. Draft preview returns to the same editor section without discarding unsaved edits.
- Preserve leading blank highlight rows in partial translations to avoid shifting their identities.

## Boundaries
No changes to furniture register markup, backend, IPC, translation runtime, data model, import/export, storage, publication or templates. Deeper product, image and property-link workflows are separate later phases. Only two UI files, version metadata and tests/release documentation changed. Existing tests adjusted for the approved navigation and summary changes.

## Validation
Chromium test exercises actual furniture renderer, real catalog core and simulated IPC/translation, including failed save/translation, all sections, partial translation, nested fields, new package identity, preview, room editing and 1500/1200/1040 px widths. Actual local translation engine and full Electron/Windows not run. No live media service tested. Screenshots use demo data without images.
