# WSET v1.0.325 – Visual Furniture Editor

Baseline: WSET v1.0.324. MAL-12 v1.0.96 detail page and its CSS used as the visual reference. This is a source release for development testing, not a production deployment or Windows installer.

## Native workflow

- Møbelpakker → Pågående jobber → Ny pakke; Rediger from either server register. The existing top New button also opens the native editor from the server tabs. No local catalogue pull, project save, ZIP or FTP is required for editing a server job.
- Visual gallery, cover/reordering, price panel, localized content, room groups/products with quantity, unit price, product image, description, order controls, options, delivery, FAQ, property references and preview mode. Quote button is inactive in the editor. Existing languages are preserved. A new supplier can be created by name while saving a package; full supplier maintenance remains in the existing local administration/synchronization flow.
- Work is saved directly through the authorized Furniture Service connection. The core edits only the selected package in the existing revision-checked snapshot/commit protocol, preserving all other records and media. `publishIds: []` is mandatory for editor saves. Published content remains unchanged until explicit distribution from Pågående jobber. DEMO identity/status cannot be changed by the editor. Drafts require a name, slug and supplier; a new draft may be saved without a cover, but distribution requires a cover and active supplier.
- Images: JPEG, PNG, WebP, AVIF; signature and hash validation, content-addressed upload, no overwrite of existing image references. Editor image loading is bounded to 80 MB per package. Upload errors may leave unreferenced content-addressed assets; no destructive cleanup performed. Revision conflicts or uncertain commit results require reopening the register. Existing local copies are intentionally not silently refreshed; legacy writes remain revision-checked.
- Separate visual editor stylesheet and component. Existing legacy editor, supplier UI, property, rental, server manager, and PHP runtime preserved. No schema/service upgrade needed if Furniture Service 1.2.0 is installed and verified.

## Tests

50/50 targeted Node tests (8 new); both real demo ZIP fixtures provided through environment variables. PHP validator exercised, no live SQL execution. Four Chromium scripts passed with simulated IPC: new furniture editor, legacy furniture database/FTP, shared registers, visual rental editor. Source inventory verified. See qa-logs/v1.0.325-*.txt. Not a full regression suite, no live Alwaysdata, MariaDB or Windows/Electron build tested. Node test environment v22.16.0, below the declared production minimum (22.23.4); production build not attempted.

## Limitations / next

MAL-12 v1.0.96 does not expose a reusable editing/rendering contract for these pages. Visual editor uses its actual detail layout and adapted style rules, not the real site renderer. Full website integration remains planned for MAL-12 v1.0.97; the site is not yet switched to these databases. Existing translations editable manually; automatic translation is not connected to the new visual editor. Existing production scope unchanged (CBPM development only). Supplier maintenance remains legacy except simple supplier creation during package editing. No database or server files changed by this release process.
