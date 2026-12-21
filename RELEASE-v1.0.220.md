# WSET v1.0.220 – Clean License Integration & Application Restoration

## Oppdatering
Grunnlaget er v1.0.204. Utvalgte senere XML-feed-/eiendomsforbedringer, innloggingsdesign, sikker lokal lisensiering og automatisk moduldistribusjon er integrert på nytt. Alle ni opprinnelige hovedsider er synlige; tilgang styres av de signerte rettighetene, ikke navnet på kontotypen. Et åpnet prosjekt og eksisterende PIN-lås kan fremdeles være nødvendig for enkelte operasjoner.

## Installasjon og konfigurasjon
1. Ta backup av WSETs eksisterende arbeidsområde og License Manager-databasen. Ikke slett prosjekter eller lokal innloggingsinformasjon.
2. Bruk Universal License Manager v1.6.3. Importer `WSET-Program-Manifest.json` under Programmer. Kontroller eksisterende matrise manuelt: `project.manage` og `website.edit` skal være aktivert for kontoer med full tilgang. Import kan bevare eksisterende valg og gamle rettighetsrader; de 52 gamle operasjonsrettighetene brukes ikke av den nye WSET-modellen. Kontroller eventuelle individuelle overstyringer. Aktiver lokal lisensiering og sikker klientaktivering hvis disse er slått av. 
3. Importer, frigi og tildel ønskede modul- og malpakker i License Manager. Malen må være en gyldig redigerbar WSET-mal med isolert renderer v2. Modulpakkene må være kompatible og signert. Bruk eksisterende program-ID `wset`.
4. Pakk ut kildekoden i ny mappe. Kjør `npm install` og `npm run dist` med støttet Node-versjon. For lokal testserver leser byggeprosessen offentlig signeringsnøkkel fra den lokale ULM-databasen. Ingen privat nøkkel pakkes inn. For produksjon må en betrodd offentlig nøkkel og serveradresse konfigureres etter eksisterende byggekontrakt.
5. Installer WSET, logg inn via lisensserver med eksisterende personlige passord (eller synkroniser lisensen hvis du allerede er innlogget). Ved første tilknytning til lokalt arbeidsområde med eksisterende prosjekter kan du få en bekreftelse på at kontoen skal få tilgang til dette arbeidsområdet. Ikke bekreft hvis arbeidsområdet tilhører en annen bruker.
6. Tildelte maler lastes ned i det eksisterende lokale malbiblioteket. Opprett eller åpne prosjekt deretter. Et malarkiv er ikke en synkronisering av en annen PCs prosjektdata. En ny malversjon installeres i biblioteket uten automatisk overskriving av eksisterende prosjekt. Eksisterende prosjektimport og prosjektlagring beholdes; direkte import av mal-ZIP går via License Manager. Bruk Synkroniser lisens ved endrede tildelinger eller hvis pakker avventer installasjon.

## Tilgang
- `project.manage`: komplett lokalt prosjekt, driftsoppgaver og prosjektadministrasjon. 
- `website.edit`: redigeringsmodus, beskyttede redigeringsoperasjoner, FTP og full nettstedspublisering, sammen med prosjektadministrasjon.
- Moduler: individuelle signerte tildelinger. Bare tildelte moduler vises i modulbiblioteket. Pakker installeres og aktiveres automatisk når en kompatibel frigitt pakke er tilgjengelig. Innebygget XML-feed aktiveres via lisens. De konkrete eksterne modul-ID-ene må samsvare med pakke-ID-ene. Modulkilder er ikke endret.
- Lisensverifisering skjer lokalt ved ordinær innlogging; nye/manglende pakker og fornyelse trenger serverkontakt.

## Verifikasjon og avgrensning
Se TESTRESULTATER-v1.0.220.md og qa-logs/v1.0.220-*.txt. Dette er en kildekodeleveranse for lokal akseptansetest, ikke en godkjent produksjonsinstallasjon. Windows/Electron, original MAL-12, alle eksterne modularkiver og end-to-end FTP/publisering med reelt nettsted er ikke verifisert. Historiske tester som forutsetter den gamle innebygde lisensserveren er erstattet av test mot ULM 1.6.3. Ingen ULM-oppdatering er nødvendig for de testede kontraktene.
