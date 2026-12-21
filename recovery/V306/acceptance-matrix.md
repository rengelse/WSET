# WSET v1.0.306 – Complete Architecture Consolidation & Release Candidate

**Status: kandidat for avgrenset brukertest i CBPM. Ikke produksjonsgodkjent.**

Grunnlag: WSET v1.0.305 FULL SOURCE, MAL-12 v1.0.96 (rot og faktisk ZIP), Property Service v0.4.5. Ingen endringer i MAL, Property Service, SQL, CB1 eller kundedata.

## Endringer og bevis
- `designer/main.cjs`, `designer/core/project-operation-gate.cjs`: native Property Service IPC og periodisk feedarbeid koordineres med prosjektets operasjonskø. Fanget prosjektidentitet kontrolleres før og etter autorisasjon; ventende jobber kan kanselleres, og rettigheter kontrolleres på nytt ved start. Testene bruker simulert kjøring, ikke en levende MariaDB-instans.
- `designer/core/operation-lifecycle.cjs`, `designer/core/unified-access.cjs`: konsoliderte operasjonsklasser, eksplisitt avvisning av utgåtte kanaler; eksisterende native rute-/kategorikontroller er beholdt. Adressehjelpere for øvrige arbeidsflyter beholdes.
- `designer/ui/property-manager.js`: seks ubrukte køhjelpere og foreldet XML-målvalg er fysisk fjernet. Historisk køprojeksjon er isolert i testgrunnlaget, ikke pakket programkode. Serverens native sideinndeling og utvalg beholdes.
- 7 nye native tester, migrerte testkontrakter for kø, tilgang og prosjektbinding. Ingen testfiler er fjernet fra aktivt manifest; ingen hele programfiler er slettet i V306. Historiske aktivitetsetiketter, migreringsdata, delte kontrakter og testreferanser finnes fremdeles. Dette er ikke bevis for at absolutt all overflødig kode er borte.

## Endelig testkjøring på frosset kildekode
| Område | Resultat |
|---|---|
| Native Node-sluttkontroll | 75 pass / 0 fail / 0 skip |
| Målrettet regresjon etter UI-opprydding | 26 pass / 0 fail / 0 skip |
| Fem native Chromium-skript | 5 av 5 exit 0; mockede API-kall |
| Faktisk Property Service PHP-enhetstester | 3 av 3 testfiler exit 0 |
| Samlet aktiv Node-pakke | 285 filer, 1821 utfall: 1507 pass / 42 fail / 272 skip; exit 1 |
| Nye feilidentiteter vs V305 | 0; fem tidligere feilidentiteter ikke lenger rapportert som feil |
| Syntaks endret JS | Bestått |

Testutvalgene overlapper. Summen av beståtte tester skal ikke summeres på tvers. `full-285.log` og `full-285.jsonl` er autoritativ sluttrapport; pre-final og before-ui-purge er tidligere diagnostikk. Nettleserskriptene er et målrettet utvalg, ikke alle 165 registrerte nettleserskript. Native testresultatene er ikke en komplett dekning av alle driftsforhold.

## Åpne avvik og dekning
Alle 42 feilede utfall har egen rad i `remaining-test-failures.csv`: 13 oppstartsfeil i gamle testavhengigheter, 22 utgåtte testgrensesnitt/-kontrakter, 4 uavklarte testforventninger/funksjonsparitet og 3 kjente MAL-12-prisattributtavvik. Klassifiseringen er en triage, ikke en godkjenning av funksjonsparitet. Oppstartsfeilene inkluderer generelle mal-/modultester. De fire uavklarte forventningene omfatter bl.a. visning/gruppering av køfeil, filterflyt og bekreftelser. Ingen feilende tester er skjult. De 3 møbelprisavvikene er holdt utenfor denne WSET-kodeendringen.

`skipped-tests.csv` har 272 rader. 8 eksplisitte årsaker, 237 nærliggende kildeindikasjoner og 27 uten entydig avklaring. Kildeindikasjoner er heuristiske, ikke en verifisert årsak for hver enkelt test. Filens miljøvariabler er kun spor. Endelig avklaring av alle skips er ikke oppnådd. Manglende/eksterne testgrunnlag omfatter bl.a. modularkiv, QuickJS, Sharp, andre maler, RedSP-fixture, plattformavhengigheter. Node v22.16.0 er under deklarert minimum >=22.23.4; PHP v8.4.24 mangler pdo_mysql/XMLReader/DOM i testmiljøet. Full Astro-bygg, Windows/Electron, produksjons-QuickJS, ekte SFTP/FTP og live MariaDB/Alwaysdata er ikke verifisert.

## Praktisk aksept – CBPM, ikke CB1
Bruk testprosjekt og backup av program, prosjekt og serverkonfigurasjon. Ikke slett database, kundedata eller hele webhotellet for å teste. Følgende er ikke utførte tester:
1. Start WSET på Windows fra ren programmappe og åpne et eksisterende testprosjekt. Sjekk MAL-12, konfigurert API og korrekt prosjektidentitet.
2. Les New og Used; sammenlign tellinger med server. Test paginering, filtre, boligdetaljer, kladder, egne annonser, bilder, markeringer og nybygggruppering. Kontrollér at feil i API gir utilgjengelig-status, aldri et gammelt XML-register.
3. Test feedinnhenting og godkjenning med testdata. Kontrollér rettigheter, avbrutt jobb og samtidighet: forsøk prosjektbytte under aktiv skriveoperasjon, kanseller ventende jobb og sjekk at den ikke utføres senere. Kontrollér kvittering ved avbrutt sletteforbindelse i isolert test.
4. Generer nettside, vis Designer, bytt kompatibel mal, publiser til isolert webrot. Verifiser offentlig katalog og detaljer mot MariaDB; ingen lekkasje av private data eller tokens. Kontroller API-health med autentisering.
5. Test gjenoppretting av API-inngang i isolert webrot med eksisterende privat Property Service; bekreft at privat konfigurasjon og database ikke endres. Selve private tjenesten må fremdeles være installert separat. Full nyinstallasjon på tomt webhotell er ikke bevist.
6. Lagre, kopier og eksporter/importer testprosjekt. Kontrollér at historiske data bevares uten operativ XML-skriving. Kontrollér Analytics, møbel- og utleievisning mot eksisterende funksjoner.
7. Gjennomgå de åpne dekningspunktene og eventuelle observerte feil. Godkjenning først når relevante funksjonskrav og miljøtester er verifisert. CB1-produksjonstilpasning og Furniture/Rental redesign er utsatt som avtalt.

Reproduksjon (bruk støttet Node-versjon, faktiske arkiver og nødvendige avhengigheter):
`PROPERTY_SERVICE_TEST_ROOT=<privat-runtime-rot> node scripts/run-active-tests.mjs --mal-root <MAL12-rot> --mal-archive <MAL12.zip> --report-dir recovery/V306 --concurrency 8`
