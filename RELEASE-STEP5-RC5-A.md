# WSET v1.0.240 STEP5 RC5-A — first stabilization tranche

Test release only. Derived from the exact RC4 full-source archive. MAL-12 v1.0.74 STEP5 RC2 unchanged. No deployment to the user's test host or production.

## Implemented
- Import queue: one analysis request with viewSnapshot=true returns all rows (including rejected) plus counts/filters. Browser projects category, supplier, type, search, page and page size without further IPC or XML parsing. Select-all-filtered uses the same in-memory set with existing bulk-action eligibility. Explicit refresh and mutation completion still reanalyze; existing table remains during refresh, latest selected category applied to result. Failed refresh clears old rows and shows error. No new local XML register.
- Register filters request viewOnly=true, reuse a successful server read in main-process memory scoped to active project/profile and connected state. No server fetch or on-disk register fallback for those requests. Full refresh still reads server. Data remain on screen during refresh, marked with last read timestamp; error clears the view. Filtering while a refresh is pending is replayed with latest filters. This is memory projection, not an authoritative register or offline editing mode. Actual server writes still use RC4 fresh-read/identity guards.
- Unlock and lock get a separate serialized access lane; they may overlap a property job. Authorization/PIN and transition checks retained. Unknown/shared writes still have conservative gate. No claim that all global locks or project-switch blockers are removed.
- Hide old footer job indicator when the global tray exists (closing status remains); remove extra property progress meter and retain failed-job retry/discard. Global tray remains the progress surface.
- Avoid initial property register load when the workspace is hidden. No new licence permission or template changes.

## Test evidence
- 232/232 Node tests passed, no failures or skips in targeted suite, including prior RC4 register integrity/rollback/SFTP tests, queue/access regression, packaging checks, and real feed snapshot vs legacy filter semantics. One older static guard assertion updated to recognize both queueBusy and queueRefreshing. After a small footer-closing tweak, 4/4 new tests passed again. Full suite not executed in this tranche; prior broad failures not resolved or reclassified.
- Chromium actual renderer with mocked IPC: 60 fixture rows; categories, search, paging, page size, list/grid keep queue fetch count at 1. Explicit refresh creates second fetch and leaves table visible; category changes while pending are applied after result. Not a live Electron/server integration.
- 10,000 synthetic rows: 20 pure in-memory projections including JSON serialization took 8.5 ms combined in Node VM in targeted run. Not a measured end-to-end user interaction, server transfer, or full XML import benchmark.
- Node v22.16.0 in this environment is below package's declared >=22.23.4 engine. No actual Windows installer build or full webhost/PHP verification. Existing RC4 integrity requirements unchanged.

## Remaining before RC5 completion
Central resource scheduler for all IPC and server routes; remove remaining broad gates and allow safe project switching with immutable job context; complete read coalescing and cancellation; incremental feed/index maintenance and queue delta updates; single property write engine and legacy local XML removal; optimize other modules; full regression classification and integration tests on test host/Windows. Register filtering still uses lightweight IPC for grouping/projection. Reopening a view or completing a mutation can still cause full analysis; not all data reads are coalesced. Access lane is a specific improvement, not the final architecture. Same-resource actions may still be blocked. No public release.

## Reproduce
`node --test tests/rc5-view-and-access.test.mjs tests/background-job-engine-rc4-v240.test.mjs tests/property-background-rc3-v240.test.mjs tests/unified-property-approval-v239.test.mjs tests/property-register-legacy-rc2-v240.test.mjs tests/property-operations-v1.0.204.test.mjs tests/property-identity-v1.0.201.test.mjs tests/server-publication-rc42.test.mjs tests/server-manager-rc41.test.mjs tests/property-register-initialization-v236.test.mjs tests/xml-engine-step1-v240.test.mjs tests/app-packaging-rc56.test.mjs tests/packaging-startup-v1.test.mjs tests/property-url-feeds-v1.0.201.test.mjs`
`python tests/rc5-queue-view-browser.py`
