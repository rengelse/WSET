# WSET v1.0.224 – Project Versioning & Assigned Project Status

Grunnlag: WSET v1.0.223. Kompatibel med License & Product Manager v1.8.1 og Universal License Server v1.0.1. De to sistnevnte oppdateres ikke.

## Endringer
- Eksport av redigerbar prosjekt-ZIP spør etter prosjektversjon (for eksempel 1.0.0). Versjonen lagres i `wset-project.json` som `projectVersion`; formatVersion=1, malversjon og programversjon er uendret. Ved neste eksport i samme økt eller ved eksport av et tildelt prosjekt foreslås neste patchversjon dersom grunnversjonen har format X.Y.Z. Valget må bekreftes, og er ikke en automatisk ny serverrelease. For lokale prosjekter uten kjent versjon etter omstart foreslås 1.0.0; velg ny versjon ved oppdatering av en tidligere distribuert pakke. Ingen endring i prosjektets database eller nettsteddata.
- Mine prosjekter erstatter Mine nettsteder i brukergrensesnittet (NO, EN, ES). Nettsidebegrepet beholdes der det gjelder nettsideinnhold eller publisering.
- Mine prosjekter viser alle gjeldende tildelinger separat fra lokale prosjektkort. Installert versjon, tilgjengelig versjon, nedlasting, installasjon, venting, manglende pakke, feil og ny versjon vises. Statusen oppdateres ved lasting/polling og kan synkroniseres med eksisterende Synkroniser nå. Lokal prosjektkopi beholdes ved oppdatering eller pakkefeil. Statusvisningen gir ingen nye rettigheter. En pakke som ikke er installert, kan ikke åpnes fra statuslisten.
- Eksisterende ZIP-format, signatur-/integritetskontroll, arbeidsområde, lisensprotokoll og publiseringsmotor er beholdt. Ingen nye serverendepunkter eller migreringer. Maleksport og backup har uendret format.

## Bruk
Pakk ut kildekoden i ny mappe. Behold eksisterende arbeidsområde og lisensdatabase. Kjør `npm install` og `npm run dist`. Ingen ny manifestimport eller endring av lisensserver nødvendig.

1. Åpne prosjektet i WSET og velg Eksporter prosjekt. Velg prosjektversjon, bekreft størrelsesanalyse og lagre ZIP.
2. I License & Product Manager: Produkter → WSET → Prosjekter → Importer prosjekt (ZIP). Velg kunde og ZIP. Navn og versjon leses fra manifest, ID genereres av server. For en eksisterende pakke brukes Importer ny versjon.
3. Tildel prosjektet til kunden/brukerens lisens. Logg inn i WSET, velg Mine prosjekter og Synkroniser nå ved behov.

## Avgrensning
Server/Manager har fortsatt maks 64 MiB per prosjekt-ZIP og 512 MiB utpakket innhold. Større lokale WSET-eksporter kan ikke distribueres med disse serverversjonene. Eksisterende lokal prosjektkopi erstattes ikke automatisk ved ny serverversjon. Faktisk Windows-installasjon og full fysisk Electron-kjøring er ikke testet i dette miljøet.
