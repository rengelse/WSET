# WSET v1.0.333 – Extended Property Information
Baseline: WSET 1.0.332, Property Service 0.4.11. Client-only update.

The existing private detail responses are used to present three read-only tabs in the import queue (New/Existing) and published register: Tilleggsinformasjon, Økonomi and Kilde. Existing information, photos, descriptions, edits and publication behavior are unchanged. Values are read from the retained source tree and existing normalized data; empty values are distinguished from zero. Supplier language variants in the new private tabs use the existing WSET locale if present, otherwise a labeled source language. No change of translation, XML parser, database schema, public API, MAL-12, CSS or server runtime. Original source structure can be inspected in the private Kilde tab; it is displayed as escaped text, not active HTML. No new API calls or writes are needed to display these fields.

MediaELX profile continues to accept both XML-M v1 and Kyero 3. Kyero must satisfy the existing Existing/sale profile requirements. Real MediaELX Kyero feed has not been supplied/tested.

## Verification
- New Chromium integration test uses actual PHP-normalized MediaELX fixture and simulated private IPC in both published register and Used queue. Checks zero/missing, source references, source URL and private read-only behavior.
- Existing own-ad register Chromium regression passed with simulated IPC.
- 24 targeted Node tests passed, 4 skipped: PHP XMLReader unavailable and three MAL-12 archive-dependent tests lack their expected fixture paths.
- No live Alwaysdata/Electron test or full regression. RedSP/HabiHub use same private presenter, but not individually browser-tested with real feeds in this release.

Update WSET only; no new server deployment, configuration or feed import required for already stored source trees. Close WSET before extracting UPDATE over 1.0.332. Take backup first. No file deletion.
