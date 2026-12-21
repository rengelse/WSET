# WSET v1.0.143 – Technical Stabilization & Publication Integrity

**Status:** Testkandidat (ikke produksjonsgodkjent). Basis: WSET v1.0.142. Rettingene F20–F26 er implementert og målrettet regresjonstestet. Resten av revisjonen er åpen. Ingen gamle kildefiler eller tester slettet. Ingen endring i nettmaler, signerte moduler eller den universelle modulkontrakten. Ingen legacy-renderer gjeninnført.

## Korrigeringer og verifikasjon

| ID | Rotårsak og endring | Verifikasjon / restbegrensning |
|---|---|---|
| F20 | `publication-markup.mjs`, `universal-website-assets.mjs`, `publication-layout-integrity.mjs`: skill CSS og JS, krev aktiv ressurs. Avvis `nomodule`, feil script-type, deaktivert/alternativt stilark, ikke-universelt media for obligatoriske stilark, og feilklassifiserte modulressurser. | Målrettet test bestått; konservativ kontroll av literal HTML, ikke en full HTML5-parser eller nettleserkjøring. |
| F21 | Normaliser lokale URL-er relativt til dokumentets leveringssti, inklusive dynamiske eiendomsskall. Duplikater identifiseres på samme fil uavhengig av query/hash. Avvis `base href` i native dokumenter. Security-paritet sjekker ressursrekkefølge, aktiv status, type, attributter og query/hash ved mapping/bundling. | Målrettet test bestått. Faktisk signert Security-modul og optimalisert sluttarkiv ikke tilgjengelig. Streng sjekk kan avvise ikke-verifiserte transformasjoner; ikke omgå den. F03 (transitiv cacheversjonering) er fortsatt åpen. |
| F22 | `website-generator.mjs`, `publication-stages.mjs`: beregn forventede skall for aktive nettsidespråk og aktiverte eiendomskategorier fra prosjektkontrakten; sjekk begge PHP-fragmenter i rå- og sluttpakke. | Negativ test for begge/ett manglende fragment, positiv komplett test. Actual native MAL-12 VM-graf også bestått. Ikke full Astro-bygging. |
| F23 | `rental-catalog.mjs`, `preview-server.mjs`: samme katalogleser, manifest-, bilde- og serialiseringskontroll for preview/overføring. Tom ikke-importert katalog tillates i preview, ikke som automatisk publisering. | Demo HTTP 200; duplisert XML/JSON og manglende bilde avvises begge steder. Lesing validerer alle refererte bilder; ytelse ved maksimal katalog er ikke profilert. |
| F24 | Kompakt normalisert JSON, sluttgrense på 2 MiB før bygging/overføring; bare publiserte boliger. | Actual MAL-12 PHP 8.4.24: 2 096 119 byte inn og ut, 125 poster HTTP 200; før retting 2 128 636 byte og 503. Original demo: 6 boliger og 29 bilder HTTP 200 med identiske bildebytes. |
| F25 | `furniture-private-publication.mjs`, `template-contract.mjs`, `main.cjs`, `server-workspace.js`: kilderegister og målprosjekt holdes adskilt. Bruk målmalens native renderer, språk og rute; ingen permanent endring i noen av prosjektene. Mål og fingerprint beholdes mellom klargjøring og start. | Faktisk demo og native MAL-12 v1.0.56, valgt pakke, tre språk, 32 oppføringer; originaldata uendret. Alle 12 historiske feilende møbeltester gjenopprettet. Fjernserverens malidentitet kan ikke verifiseres automatisk; bruker må velge riktig serverprofil. Electron-dialog, produksjons-QuickJS og faktisk FTP/SFTP ikke kjørt. |
| F26 | `safe-report-write.mjs`: felles rapportlagring for Website Security og Universal Module, kanonisk ordinær rot, avvis symbolske lenker, kontroll av eksisterende mål, eksklusiv midlertidig fil, atomisk rename og størrelsesgrense. Registrert i appens pakkeliste. | Test av lenket rot, lenket mål, normal skriving og samtidige rapporter bestått. Ikke garanti mot vilkårlig samtidig ekstern manipulering av filsystemet; Windows-junctioner/ACL ikke kjørt. |

## Tester

Kjørt Linux, Node 22.16.0 (deklarert minimum 22.23.4), PHP 8.4.24. Ingen npm-avhengigheter installert i revisjonsmiljøet. Trusted Node VM kun i testfixturer; ingen produksjonsfallback.

| Kjøring | Totalt | Bestått | Feil | Skip |
|---|---:|---:|---:|---:|
| v1.0.142 standard | 678 | 466 | 62 | 150 |
| v1.0.143 standard uten eksterne fixturer | 685 | 471 | 62 | 152 |
| v1.0.143 med tilgjengelige native/demo/modul-fixturer | 685 | 502 | 46 | 137 |
| Nye F20–F26 tester med faktiske fixturer | 7 | 7 | 0 | 0 |
| Historiske møbeltestfiler (inkl. tidligere beståtte) | 16 | 16 | 0 | 0 |
| Historiske språk-/SEO-testfiler (inkl. tidligere beståtte) | 13 | 13 | 0 | 0 |

Alle 62 opprinnelige standardfeil er kartlagt. 16 av disse består med faktisk native testbinding, uten å endre de opprinnelige funksjonsassertene. De 46 gjenværende er de samme importfeilene mot fjernet legacy-kode; ingen nye feilede tester. 13 opprinnelige skips aktiveres med fixturene; to nye regresjoner trenger eksterne fixturer og er bestått i fixturkjøringen. Signed Privacy-testen bruker faktiske v1.3.2 (historisk testnavn 1.3.0). Ingen skip-betingelser på gamle tester er endret. De 16 native testene feiler eksplisitt hvis fixturen ikke er satt, slik at manglende dekning ikke blir skjult. Ikke forveksle en importfeil i en testfil med kun ett udekket funksjonskrav: flere opprinnelige assertions nås aldri.

### Reproduksjon

Bruk originale arkiver fra v1.0.142-handover. Pakk MAL-12 v1.0.56 ut i en separat mappe. Pakk ut utleiedemoen, bruk mappen `storage/imports/Property/Rentals`. Sett følgende miljøvariabler til faktiske lokale stier:

- `WSET_TEST_NATIVE_TEMPLATE_ROOT`: utpakket MAL-12 v1.0.56.
- `WSET_TEST_NATIVE_TEMPLATE_ZIP`: originalt MAL-12 v1.0.56-arkiv.
- `WSET_TEST_RENTAL_FOLDER`: utpakket Rentals-mappe.
- `WSET_TEST_FURNITURE_DEMO_ZIP`: CBPM-Furniture-Demo-Collection-v1.1.0.zip (ikke PRIVATE-UPLOAD-arkivet).
- `WSET_TEST_PRIVACY_130_ZIP`: Privacy-Cookie-Consent-v1.3.2-MODULE.zip (historisk variabelnavn).

Kjør `npm test`, eller `node --test tests/technical-stabilization-v1.0.143.test.mjs` for målrettet F20–F26. `npm run test:publication-integrity` inkluderer de nye testene. Bruk Node-versjonen deklarert i package.json ved faktisk akseptanse. Fullstendige logger og kildefildiff er i separat bevispakke.

## Utestående før produksjon

F05: migrer 46 importfeil med bevart historisk funksjonsdekning, og kjør 137 gjenværende skips når riktig fixture/miljø finnes. F02/F03/F04/F10/F11/F12/F14/F16/F17/F19, R01/R02 og øvrige avgrensninger fra revisjonen må fortsatt behandles etter sin dokumenterte status. Full revisjon av IPC, prosjektdata, UI, språk, backup og media er ikke ferdig. Produksjons-Electron/QuickJS, Astro, Windows-installasjon, faktisk webhotell og full samkjøring med Analytics, Currency, Website Security og Smart Assistant er ikke verifisert i denne versjonen. Ikke bruk denne kandidaten direkte på produksjonssider.
