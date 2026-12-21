# WSET v1.0.328 – Unified Design System & Property Workflow
Development candidate; baseline v1.0.327. Server/runtime changes deliberately excluded from this package.

## Implemented
- New `Upubliserte boliger` tab for own hidden server drafts. Published, New and Existing feed tabs retained. The own-create entry moves from Used feed queue to the dedicated register. Original editor remains the reference and is reused.
- Server reads via existing Property Service v0.4.8 `workspace-register` (own, Existing, draft) and private `property` details, with category revision pinned across pages and per-record detail revision verified. No local catalogue; existing hidden DB records only. Search, status/type/place filters, selection, list/grid, paging, and selected publishing. Publication checks complete required fields and existing language readiness; sequential revision-checked writes stop on first error. 404/error is not a confirmed empty register.
- Furniture/rental registers and editors share the property CSS classes for workspace, toolbar, fields, cards, tabs and thumbnails. Legacy duplicate register styling removed; domain-specific composition CSS remains. No global theme redesign. Actual browser screenshots in qa-logs (isolated modules, simulated server; not a live Electron session).
- Own editor's previous draft picker removed; register handles selection and return. New drafts can be opened even if the register cannot be read, but writing requires the service.

## Important restrictions / unfinished
- Existing Property Service edits to an already published own property write the live row. This candidate explicitly blocks that own-editor path rather than presenting unsafe live writes as isolated draft saves. A properly versioned server migration and API supporting a separate working revision is still required. Other pre-existing property administration paths are not redesigned. Do not deploy as a full production workflow replacement.
- Furniture/rental still use their v1.2.1 validation contract; fully empty drafts and persistence of original language/translation metadata across sessions are not completed. No database schema or server component upgraded. Private drafts that meet existing minimum requirements are stored in the existing server tables. No production data changed.
- HTTP 404 root cause on Alwaysdata not fixed. Actual MariaDB, Alwaysdata, Windows/Electron, live translation provider and full regression not verified. Own register fetches complete private draft details sequentially (not the published property universe).

## Verification
- 50/50 targeted Node tests, including the supplied demo archives. Existing PHP validation/contract tests are included, not live SQL execution.
- Two browser test scripts passed: unified furniture/rental workflow and new property own register, simulated IPC. A legacy v253 browser test timed out expecting `.pd-native-preview`; not counted as a pass. The old native preview assertion is not the acceptance criterion for this candidate. Full regression not run.
- Syntax checks and original Property Service recovery hashes verified; UPDATE overlay compared to FULL SOURCE.
