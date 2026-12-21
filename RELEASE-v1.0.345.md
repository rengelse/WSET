# WSET v1.0.345 – WYSIWYG Rental Editor

Baseline v1.0.344. Rental editor only; Furniture editor, property editor and existing public website layouts unchanged.

- Use the common WSET property-editor toolbar, SVG flags, language status, original language and existing translation action. Keep original translation semantics, including preservation of manual translations. Return action on register tab line. Remove separate editing/preview modes.
- Three-column rental view follows the approved layout: gallery, rental summary and highlights, formatted nightly starting price. Existing six content tabs retained. No booking calendar, price enquiry, guest booking fields, availability controls or contact card. No broker selection or new rental attributes.
- One pencil per editable card, existing fields in dialogs. Field dialogs have cancel/apply, photo dialog uses the existing add/cover/reorder/remove controls and closes with Ferdig. Media and field changes are saved with the existing draft save path. Empty drafts may be saved; publication validation stays unchanged.
- Forkast: new unsaved entry discarded locally; saved unpublished non-DEMO entry deletion uses the existing Rental Service revision-checked commit with server-side confirmation. A published entry retains its public and saved private versions; only local edits discarded. Server runtime, schema and HTTP API unchanged. No MAL or server upgrade required.
- Register tabs retain actual current labels (Publiserte utleieboliger / Annonser). Both published and pending entries open the same rental editor.

Verification: 31 targeted Node tests passed, 1 skipped. Rental-editor Chromium scenario, unrestricted-drafts browser scenario (both rental and furniture) and existing rental-database publication handler browser scenario passed using simulated IPC. Two further legacy browser scripts were adapted to modal inputs but did not finish during the parallel test run. Source inventory and Electron Builder configuration validated; full Windows installer, full regression and live server not tested. Screenshots are isolated Chromium UI renders with existing bundled sample imagery, not live website or full Electron captures.
