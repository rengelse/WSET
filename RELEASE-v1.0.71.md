# WSET v1.0.71 – Furniture Editor UX & Product Table

Bygget på **v1.0.70**. Korrigerer Møbelpakker → Rediger → Innhold etter det godkjente WSET-designet, med samme tydelige toppseksjon, fanemønster, farger og arbeidsflyt som Eiendommer.

## Endringer

- Kompakt pakkeoversikt med hovedbilde, navn, DEMO, publiseringsstatus, leverandør, pris og antall rom/produkter.
- Romvelger på venstre side; en redigerbar produkttabell for aktivt rom på høyre side.
- Legg til / fjern rom, legg til / fjern / sorter produkter; individuelle produktfelt for navn, beskrivelse, antall, bilde fra prosjektets mediebibliotek og valgfri enhetspris.
- Rom og produktlinjer beholder stabile ID-er når de redigeres, flyttes og lagres. Språkbytte bevarer allerede registrerte oversettelser.
- Høyrepanelet i møbeloversikten viser nå en kompakt oversikt over inkluderte møbler.
- Forbedret validasjon av produktbilder, priser, lister og antall. Tidligere XML/JSON/ZIP-kataloger og demopakker støttes uten konvertering.
- ZIP-import kan nå hente produktbilder i tillegg til hovedbilde/galleri; XML-parseren støtter valgfrie produktdetaljer og eksplisitte rom-/produkt-ID-er.
- Ingen endringer i CSS for andre arbeidsområder og ingen endringer i nettsidemalene. Total pakkepris blir ikke kalkulert fra produktenes enhetspriser.

## Testresultat og avgrensninger

- Komplett automatisk testkjøring: **478 bestått / 0 feilet / 155 hoppet over (633 totalt)**.
- Nye målrettede modell- og grensesnitt-tester samt ZIP-test for produktbilde er bestått.
- Chromium kan startes, men åpning av lokale og localhost-sider blokkeres av nettleserpolicy i testmiljøet (`ERR_BLOCKED_BY_ADMINISTRATOR`). Derfor er faktisk visuell Windows-/Electron-akseptansetest **ikke** fullført.
- Dette er **full kildekode** og en **kildekodepatch**, ikke en Windows-installer.

## Oppdatering fra v1.0.70

1. Ta en sikkerhetskopi av den eksisterende WSET-kildekoden og alle prosjekter.
2. Pakk SOURCE-PATCH.zip over rotmappen for v1.0.70-kildekoden, eller bruk FULL-SOURCE.zip som nytt kodegrunnlag.
3. Installer/bygg etter eksisterende WSET-prosedyre og åpne prosjektet på nytt.
4. Kontroller Møbelpakker → Rediger → Innhold, legg til et produkt, endre antall, sorter og lagre. Test språkbytte og import med demo ZIP.
5. Eksporter nettstedet på nytt dersom endringer i katalogdata skal publiseres.

Ingen migrering av eksisterende `furnitureCatalog` er nødvendig; nye produktfelt er valgfrie.
