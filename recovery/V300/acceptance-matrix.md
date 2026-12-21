# Endelig kontroll — v1.0.300 (ikke godkjent)

Basert på v1.0.295 avviksregister og v1.0.299 FULL SOURCE. Ingen endringer i MAL-12, Property Service, MariaDB eller server.

| ID | Status | Bevis / gjenstående |
|---|---|---|
| F01 | Korrigert i målrettet test | v296 native-data-ownership; reell Electron/serverflyt gjenstår |
| F02 | Korrigert i målrettet test | v296/v298 klargjøring, ikke komplett Astro-bygg |
| F03 | Korrigert lokalt | v298/v300 overføringsfixture; live SFTP/FTP gjenstår |
| F04 | Delvis verifisert | Native Designer test; gammel preview-server fallback og lokale endepunkter fortsatt i kildekode, nativeOnly i main |
| F05 | Korrigert i målrettet test | Native registerstatus; live skal verifiseres |
| F06 | Delvis korrigert | Ubrukelige UI-hjelpere og duplikatgren fysisk fjernet; ytterligere konsolidering gjenstår |
| F07 | Delvis korrigert | v299 gamle IPC-kanaler fjernet, v300 gamle editor-kommandoer ikke lenger implementert; revider gjenværende tilgangsregler |
| F08 | Åpen | Arkiv-/modellfelt og mediekatalog leser historiske data; migrering må verifiseres før sletting |
| F09 | Korrigert i målrettet test | Native Analytics-oppslag; live verifikasjon gjenstår |
| F10 | Utsatt | CBPM-binding og produksjonsstøtte utsettes etter avtale til CB1-fasen |
| F11 | Korrigert lokalt | API-inngang gjenopprettes i lokale transaksjonstester; privat tjeneste må installeres separat; live clean install gjenstår |
| F12 | Delvis korrigert | Aktiv WSET-publisering krever native runtime for eiendom; eldre generell validerings-/markeringskode fortsatt på disk |
| F13 | Inventar bestått | 281 Node-testfiler; manifest samsvarer med disk; 165 browser-skript og 42 øvrige test-/hjelpefiler registrert |
| F14 | Åpen | 63 feil i komplett suite, 270 skip; sammenligning viser ingen nye feilidentiteter |
| F15 | Åpen | Live MariaDB, kapasitet, samtidighet, Alwaysdata og Electron ikke verifisert |
| F16 | Åpen | Native eksport testet; faktisk backup/restore og ID-migrering må prøves |

## Residual legacy inventory
- `preview-server.mjs`: default local preview reader and historic draft-listing/draft-image/property-image endpoints still present. Main uses nativeOnly:true and explicit server reader; do not infer old endpoints are active in normal native session.
- `media-catalog.mjs`: readMediaCatalog still reads historical propertyDrafts photos into local media inventory. This is an actual remaining read in the ordinary media workflow, not just dormant code. Do not remove files from customer projects; separate historical migration media from operative media views.
- `website-generator.mjs`: old marking runtime patch branch remains for non-native generation; main requires native for property pages. General validation still accepts older contracts where explicitly configured.
- `project-archive.mjs` and model schema: old draft/marking/development and supplier archives preserved; require explicit migration policy and ID/backup checks.
- `property-server-register.mjs`, `property-url-feeds.mjs`, `property-owned-feed.mjs`, `property-sync.mjs`, `property-store.mjs`, `property-publication.mjs`, `save-recovery.mjs`, `property-drafts.mjs`, `kyero-partner-export.mjs`: no literal import path from main after the extracted dependencies, but retained historical implementations/tests and still in the packaging inventory. Not physically deleted. Static dependency scan is not proof of dynamic reachability.
- `server-manager.mjs`: generic import-target mapping still shared with Furniture/website; intentionally preserved. Old direct XML property commit implementation removed from manager; legacy module remains in source.
- Historical browser scripts may still invoke retired editor contracts. Five current browser scripts passed, not the entire 165-script browser inventory.

Final acceptance requires eliminating or isolating these paths from shipped runtime, resolving the failing/skip test contracts with actual fixtures and preserving coverage, and running end-to-end acceptance in the actual environment. Do not declare full consolidation or move to furniture/rentals based on this candidate alone.
