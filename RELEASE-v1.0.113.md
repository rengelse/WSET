# WSET v1.0.113 — Hierarchical Page Management & Brand Integrations

Baseline: v1.0.112. The editor builds its page tree from the optional template metadata `editorParentId`, `editorGroupId` and `editorPageGroups`. The hierarchy is administrative only; it does not change published navigation, URLs, page activation, or the template's page definitions. Groups expand/collapse independently; search opens matching branches; invalid/cyclic parents remain reachable; templates without metadata retain a flat list. Dragging remains restricted to siblings when hierarchy is present. Section switches use the saved section state and the explicit owner page ID.

Settings → Business profile now includes Facebook (`brand.facebookUrl`), Instagram (`brand.instagramUrl`), LinkedIn (`brand.linkedinUrl`) and Google review link (`brand.googleReviewUrl`). Fields accept empty values and validated HTTPS platform links. They are saved using existing project commands and storage. These fields do not implement review synchronization or social API integration; display depends on the template.

## Verification
- Targeted Node regression suite: 40 tests, 37 passed, 3 skipped (external fixture archives not supplied), 0 failed. Six new tests passed including real MAL-12 v1.0.37 import, persistence and reopen.
- Chromium renderer with MAL-12 website data and simulated Electron IPC: 34 unique pages, 15 area pages, 6 rental subpages, 3 legal pages; grouping, search, independent page switches, initial section switches and all four profile fields verified.
- Existing flat-tree browser regression passed.
- Full Electron/Windows build and full publishing/export flow were not verified. No publication, XML, booking engine or module-runtime changes. The user's previous all-on section display was not reproduced with a newly created MAL-12 project; stored disabled flags were preserved.

Run `npm test` for the full repository suite. For the real-template test, set `WSET_MAL12_ARCHIVE` to the MAL-12 v1.0.37 ZIP path before running `node --test tests/page-hierarchy-v1.0.113.test.mjs`.
