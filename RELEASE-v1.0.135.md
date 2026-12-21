# WSET v1.0.135 – Universal Rental Catalog Foundation

Based on v1.0.134. Introduces the `storage/imports/Property/Rentals/` private namespace in standard website exports, with empty images/documents/floorplans/videos scaffolds and independent rental data packaging. Existing property and furniture contracts are unchanged. The normal website transfer preserves existing private data. Backward-compatible validation accepts legacy website archives with no rental subtree; a partial or populated rental subtree in a website archive is rejected.

The new data-only core supports canonical WSET XML/JSON and ZIP source inputs, explicit demo flags, stable IDs, language objects, EUR nightly listing prices and per-rental image references. Separate private export includes only published records and their media. See RENTAL-IMPORT-FORMAT-v1.md. No UI for rental editing or import, public website reader, booking integration, availability, payment logic, external supplier adapters, or template changes. The source utility and separate private demo upload are for verifying the foundation.

Tests: targeted rental, storage, publication, archive, furniture and packaging regressions. Windows installer and actual webhotel transfer were not executed. See qa-logs/v1.0.135-targeted.log.
