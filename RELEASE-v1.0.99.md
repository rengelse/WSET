# WSET v1.0.99 – Property Location & Facilities Refinement

Baseline: v1.0.98. Changes limited to manually authored property drafts and their address lookup.

- Removed the separate pool checkbox. The private/shared/general pool facility selections now determine the existing `pool` boolean. Previously recorded pool flags without a named pool facility are shown as the ordinary generic Basseng facility; no private/shared type is inferred. Existing storage and XML schema are unchanged.
- Location starts with address search and the embedded existing map. Selecting a search result populates available address fields and coordinates; clicking or dragging the map pin uses CartoCiudad reverse geocoding. Returned coordinates do not replace the operator's selected pin coordinates during reverse lookup. Nearest addresses are approximate and remain editable.
- Manual coordinates are accessible via Avansert. Missing/failed lookup preserves coordinates and existing address fields. Latest map selection wins; late responses cannot overwrite manual edits or a different draft/project. Lookups are bounded, cached and rate-limited by the existing geocoder.
- Added one authorized IPC operation for reverse address lookup and extended the existing forward selection response. No new provider, API key, package dependency or storage model.
- External service is Spain-only. The official CartoCiudad example response was checked; direct live requests from the build environment failed DNS. Actual live map/address integration in Windows Electron is not verified.
- Node and focused Chromium test results are in the accompanying release summary; map/provider/IPC are simulated in browser tests, with real renderer and core draft save logic. No tests involving live map tiles were run.
- No changes to Nybygg, XML generation or imports, publishing, export, FTP/SFTP, website templates, or modules.
