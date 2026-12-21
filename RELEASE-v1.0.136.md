# WSET v1.0.136 – Rental Catalogue Preview Compatibility

A narrowly scoped companion to MAL-12 v1.0.53. Based on v1.0.135. Enables the template's same-origin `/api/rentals/catalogue.php` requests in Preview, serving normalized local rental data and referenced images. Does not execute template PHP in Electron. Local data is read from `<active-project>/project/property-feeds/Rentals/rentals.json` (or `rentals.xml` if JSON is absent). Only published data is returned, invalid data is unavailable, and no catalogue means an empty listing. The imported template must contain the rental endpoint and an enabled rental page. Ordinary site publication preserves separate private rental data as before; no automatic remote sync, rental administration UI, booking, or unrelated functionality changes.

Use the separate v1.0.0 demo collection on a test project; copy the contents of its `storage/imports/Property/Rentals/` to the local path above. For published website deploy separately to the original private server path. Use the same snapshot for preview/publication parity.

Source inventory, focused rental, packaging and preview regressions tested. Windows installer and complete Electron UI not tested. See qa-logs/v1.0.136-targeted.log.
