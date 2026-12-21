# WSET v1.0.84 – Legacy Compatibility & Dead Code Cleanup

## Fikset: «Privat arkiv mangler: storage/imports/Interior/Furniture/»

I v1.0.83 fjernet en opprydningssløyfe hele `Furniture/`-mappen etter at WSET hadde opprettet den. Den påfølgende ZIP-kontrollen krevde mappen og stoppet nettsidegenereringen, spesielt i et nytt prosjekt uten møbelpakker.

- `storage/imports/Interior/Furniture/` beholdes alltid som en **tom katalog** i den private nettside-ZIP-en.
- Møbelkatalog, pakke-JSON, fragments og bilder blir **ikke** inkludert i nettsidegenereringen. De publiseres separat.
- Samme privat ZIP-kontrakt verifiseres i `Publish/` og i datert publiseringsbackup.
- Ny regresjonstest dekker tom `Furniture/`, manglende møbeldata og ZIP-validering.

## Opprydding

- Fjernet den eldre katalog-v1-fallbacken fra møbelvisning og bilderuter; bare `wset-furniture-catalog-v2` støttes.
- Fjernet oppslag/fletting mot gammel `storage/imports/Furniture/` ved selektiv FTP/SFTP-publisering.
- Fjernet automatisk migrering og import av gamle WSET-arbeidsområder, prosjekter og UI-preferanser. Nye arbeidsområder initialiseres direkte med gjeldende struktur.
- PHP-lesere for eiendommer bruker kun `storage/imports/Property/{New,Existing}`.
- Enkel oversetting av midlertidige mapper fra enkelte nåværende nettsidemalers byggeskript til gjeldende ZIP-stier beholdes; dette er **ikke** prosjektmigrering.
- Beholdt sikkerhetskontroller, vanlige sikkerhetskopier, transaksjonssikker FTP/SFTP-publisering, eksisterende XML-leverandørformat og ingen offentlig eksponering av private filer.

## Verifisering

`npm test`: **691 tester totalt: 536 bestått, 0 feilet, 155 hoppet over** (miljøavhengige tester). Målrettede tester bekrefter den rettede tommappesituasjonen.

Ingen faktisk FTP/SFTP-overføring til webhotell eller full brukerinstallasjon er verifisert. Leveransen er kildekode, ikke Windows-installer.
