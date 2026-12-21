# WSET v1.0.72 – Furniture Workspace UI Alignment

**Grunnlag:** v1.0.71. Bare WSET-kildekode; nettsidemalene endres ikke.

## Endringer
- Møbelregisteret bruker nå samme overordnede sideoppbygging som Eiendommer: hvit toppseksjon, underfaner, kompakte registerfiltre, kategorifilter, liste/kortvisning, paginering og høyre detaljpanel med faner (Informasjon, Innhold, Bilder, Status).
- De fire store statistikkortene, det permanente gule DEMO-banneret og leverandør-/koblingskortene nederst er fjernet fra registerflaten. DEMO-merket beholdes på aktuelle pakker.
- Leverandørregisteret er fremdeles tilgjengelig gjennom egen fane; URL-import er en egen handling og later ikke som den er en liste over vedvarende kilder.
- Redigering under Generelt er fordelt på mindre kort for pakkeinformasjon, pris/betingelser og synlighet.
- Tilvalg og spørsmål/svar har separate strukturerte tabellrader i stedet for store fritekstfelt med syntaks. Flerspråklige tekster og stabile import-ID-er beholdes.
- Bilder og boligkoblinger har en tydeligere, mer kompakt inndeling. Innhold beholder romvelger og produkttabell fra v1.0.71.
- Ingen nye produktdatafelter, ingen endring i importformat eller maler.

## Test og akseptanse
- Kjør `npm test` og `node --test tests/furniture-layout-parity-v1.0.72.test.mjs`.
- Kontroll av import, pakke-ID-er og publisering dekkes av eksisterende tester.
- Manuell visuell kontroll i Windows/Electron må gjennomføres, særlig på smale skjermer og alle redigeringsfanene. Chromium-basert skjermbildekjøring fungerte ikke i dette miljøet.

## Oppdatering
SOURCE-PATCH er kildefiler for v1.0.71. Ta backup før oppdatering; FULL-SOURCE er komplett kildetre. Bygg Windows etter prosjektets eksisterende prosedyre.
