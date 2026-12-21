# WSET v1.0.91 – Publication Manifest Lifecycle Reliability

## Problem

Generering kunne feile med `Publiseringsmanifest i ZIP avviker fra sidefilen.` når publiseringsmotoren endret og omorganiserte møbelressurser **etter** at en modul hadde fullført publiseringspakken. Spesielt ved Website Security kan det signerte publiseringsmanifestet være flyttet fra offentlig ZIP til privat ZIP før den endelige PHP-møbelkatalogen ble bygget. Filhashene ble da oppdatert i WSETs lokale manifestmodell, mens den beskyttede manifestfilen forble uendret.

## Løsning

- Flytter den eksisterende ferdigstillingen av dynamisk møbelkatalog og rydding av separat publiserte møbelressurser fra en etterprosess i `website-generator.mjs` til et eksplisitt `finalizePackage`-steg i publiseringspipelinen.
- Rekkefølge: bygg / Smart Assistant / Website Analytics / medie- og valutabehandling / generiske modulferdigstillere / **møbelsidens PHP + manifest** / Website Security / sluttsjekk.
- Website Security får nå kontrollere det **faktiske ferdige PHP-innholdet**. Ingen nye sider eller filer blir lagt til etter beskyttelsen.
- Nekter å reparere et mismatchende inngangsmanifest automatisk; begge manifest og publiserte SHA-256-kontroller må fortsatt stemme.
- Ny, låst programfil er ført opp i den eksplisitte Electron-pakkeinventarlisten.

## Verifisering

- Regresjonstest gjenskaper nøyaktig den gamle feilmeldingen når `index.php` legges til etter at manifestet er flyttet til privat ZIP.
- Korrigert publiseringssekvens består test med et simulert Website Security-steg som flytter manifestet til privat ZIP, uten å endre integritetskravene.
- En manipulert manifestfil avvises, også i den nye sekvensen.
- Reell MAL-01-eksport gjennom WSETs generator er testet med Website Analytics v1.4.0 og aktiv møbelkatalog, både med aktiv og inaktiv eiendomsside. Nettstedet bygges via offline preview/stage/package-verktøyene; full Astro-/Windows-bygging er ikke simulert.
- Kildekode- og pakkekontroller testes før leveranse. Modul- og manifesttestene erstatter ikke et live webhotell.

## Leveranse

WSET-kildekode (FULL SOURCE + PATCH fra v1.0.90). Website Analytics v1.4.0 og alle 11 nettsidemaler videreføres **uendret**. Brukeren trenger ikke endre modul- eller malversjon for denne rettelsen.
