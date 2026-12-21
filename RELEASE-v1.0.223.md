# WSET v1.0.223 – Optimized Project Export & Portable Project Packages

## Endringer
- Eksporter prosjekt på eksisterende prosjektkort i redigeringsmodus. Eksisterende prosjekteksport fra Mine prosjekter gjenbrukes. Rettigheten `project.export` håndheves; knappen låses når rettigheten mangler.
- Størrelsesanalyse før eksport: arbeidsmappe, inkluderte/utelatte byte, antall filer og største kildegrupper. Inkludert størrelse er ukomprimert, ikke et løfte om ferdig ZIP-størrelse.
- Eksisterende eksportformat `wset-editable-project` v1 og filtrering beholdes. Genererte mapper, node_modules, tidligere arkiver og kjente private filer utelates som før.
- Lokal prosjekteksport og -import bruker diskbasert ZIP-behandling med avgrenset minnebruk, CRC-kontroll, fremdrift og avbrytelse. Midlertidig arkiv og importmappe ryddes ved feil/avbrudd. Tidligere eksport erstattes først etter vellykket ferdigstilling.
- Lokale prosjektgrenser: 2 GiB ZIP, 1 GiB per binærfil, 8 GiB ukomprimert samlet og 12 000 ZIP-oppføringer. Tekstfiler og kontrollmetadata beholder egne lavere grenser. ZIP64 er ikke innført. Mal- og backuparkiver beholder tidligere grenser.
- Eksisterende klargjøring av avhengigheter ved første nettstedgenerering gjenbrukes (kan kreve bekreftelse og nettforbindelse). Ingen ny avhengighetsinstallasjon ved import.

## Bruk
Pakk ut kildekoden i ny mappe. `npm install`, deretter `npm run dist`. Behold eksisterende WSET-data. Ingen ny manifestimport kreves.
Åpne Oversikt, velg prosjekt, klikk Eksporter prosjekt, kontroller størrelsesoversikten og velg filplassering. Importer med eksisterende prosjektimport.

## Avgrensning
Universal License Server v1.0.0 og License & Product Manager v1.8.0 er ikke endret. Deres eksisterende pakkegrenser (64 MiB ZIP og 512 MiB utpakket) gjelder fortsatt. En liten eksportert prosjektpakke er validert av eksisterende servervalidator; store lokale ZIP-er kan ikke distribueres via denne serverversjonen. Ingen endring i lisensprotokoll, prosjektformat, modul-SDK, FTP eller publiseringsmotor. Kjente private filer filtreres som tidligere; gjennomgå prosjektets egendefinerte innhold for sensitive data før deling.
