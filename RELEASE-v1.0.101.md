# WSET v1.0.101 – Furniture Room & Product Management

Base: v1.0.100. Retains the existing room selector, product table and wide editing mode.

## Changes
- Room name suggestions in supported languages, with arbitrary custom names still accepted. Other languages use ordinary free text. Room name and counts update during editing.
- Product image selection reuses WSET's visual media picker, with existing media only; search, filters, selection, replacement, clear and cancel. Media import remains in the existing Media workspace. No new media provider or storage format.
- Editable multiline product descriptions, drag handle for reorder within the current room, and existing up/down controls retained. New room/product records receive stable IDs in the editor to avoid reusing positional IDs when newly added products are reordered before saving.
- Live per-line, room and all-room product totals in EUR. Unpriced lines are excluded and partial totals explicitly identified; zero is a valid price. Product sums are informational and never alter package price.
- Product fields, localizations, existing save command and catalog data model retained. No changes to furniture register, other editor sections, gallery editor, linked properties, backend, import/export, publishing or templates. Shared visual picker receives an optional read-only-selection mode (default behavior elsewhere unchanged).

## Validation
Node: 720 tests, 561 pass, 0 fail, 159 skipped. Chromium: the v1.0.100 editor regression test passes, plus targeted product/browser test using actual furniture renderer, actual shared picker function and catalog core with simulated IPC, asset transport and media data. Verified selection/cancel/clear, drag and arrow reorder, stable record IDs and translations, multiline descriptions, live sums including partial totals, package price unchanged, saved catalog, and widths 1500/1200/1040. The minimum-width table can scroll horizontally. Full Windows/Electron and actual disk media testing remain outstanding. Screenshots use example data and synthetic image placeholders.
