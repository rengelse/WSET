# WSET v1.0.240 – STEP5 RC6-E – Controlled Cleanup & Bug Fixes

Dato: 13. desember 2026. Status: testleveranse, ikke FINAL. Grunnlag: WSET RC6-D og MAL-12 v1.0.74 STEP5 RC4 TRANSACTION; funn E-01–E-11 i Full Codebase Audit. Ingen endring av produktomfang, mal-ID, numerisk versjon, lisensiering eller godkjent layout. Ingen produksjonssetting utført.

## Korrigeringer og beslutninger

| Funn | Gjennomført | Restpunkt |
|---|---|---|
| E-01 Avbrudd | PHP gjenbruker eksisterende journal, arkivlås og katalogfase. Ved neste autoriserte PHP-operasjon kontrolleres forlatt PHP-lås og journal. Verifiserte ucommittede data tilbakeføres, committed revisjon beholdes. WSET kan be eksisterende autentisert PHP-aktiveringsvei om gjenoppretting før ny registerlesing; ingen gjentakelse av ukjent commit. | Ekte XML og webhotell må testes. Fremmed/ukjent lås, manglende bevis, korrupt backup eller eksternt endret fil blokkerer fortsatt, og kan kreve kontrollert manuell reparasjon. Ikke en generell opprydding av alle låser. |
| E-02 Filnavn | Direkte serverregister, klargjøring og PHP-commit gjenbruker navnekontrakt for bl.a. `Agency Feed.xml` og store/små bokstaver. Samme normalisering av identitet og kollisjonskontroll; fysisk navn beholdes. | Lokale historiske filnavn og øvrige gamle kildearkiver er ikke omdøpt; full live-integrasjon gjenstår. |
| E-03 Kategorimapper | Bevisst beholdt eksisterende lesetoleranse på nettsiden; begge kategorimapper kreves for skrivetransaksjon. Test av enkeltkategori og eksplisitt reparasjon. En manglende mappe skal ikke tolkes automatisk som autorisert sletting. | Ulik lesing/skriving er fortsatt en eksplisitt kontrakt. Verifiser installasjon/reparasjon mot faktisk eksisterende register; ikke påstått full samordning. |
| E-04 Serverkompatibilitet | Eksisterende SSH/PHP CLI eller autentisert HTTPS-commit utvidet med `recover:true`, ingen ny autentisering eller offentlig endepunkt. | Ren SFTP er ikke nok til å aktivere transaksjoner. Webhotellets støtte må verifiseres. |
| E-05 Analytics | SQLite-testens gamle kallforventning korrigert: V3→V2→V1-fallback for manglende søkeordrapport gir 14 første og 21 kumulative kall i fixture; negative autorisasjonskontroller beholdt. Testen krever nå den faktiske versjonssekvensen. | Ingen endring i produktets Analytics-klient og ingen påstand om færre serverkall. |
| E-06 Testgjeld | To tidligere feilede tester avklart: Analytics-kontrakt og versjonssamsvar. Versjonstest sammenligner med faktisk package.json fremfor 1.0.229. Tre nye WSET-tester. | 90 tidligere feil og 260 skips gjenstår. |
| E-07 IPC | Fjernet alltid-avvisende `propertySyncOverrides`, IPC `cbpm:property:sync:overrides` og tilhørende tilgangsoppføring. | Øvrige kandidater beholdt inntil dynamisk bruk og historisk kompatibilitet er undersøkt. |
| E-08 CSS og funksjoner | Seks identiske regelpar: fjernet tidligere forekomst i tre stilark, beholdt senere. Fjernet to ubrukte interne MAL-funksjoner `topButtons`, `updateReviewCards`. | Ingen massesletting av statisk ubrukte CSS-tokens. |
| E-09 SDK | Distribusjonskopier og vendor beholdt. | Ingen ny modularkitektur. |
| E-10/E-11 | Ikke endret polling eller pakkesystem. | Måling og miljøverifisering gjenstår. |

## Endrede produktfiler

WSET: `designer/core/property-server-register.mjs`, `property-url-feeds.mjs`, `property-xml.mjs`, `unified-access.cjs`; `designer/main.cjs`, `designer/preload.cjs`; `designer/ui/analytics-workspace.css`, `project-workspace.css`, `style.css`. Tester: `analytics-reporting-v1.0.124.test.mjs`, `topbar-refinement-v228.test.mjs`, `rc6b-prepared-transport.test.mjs`.

MAL-12: `server/property/repository/cbpm-repository.php`, `cbpm-admin.php`; `src/lib/render-site.mjs`. Tester: `scripts/test-publication-step2-v74.php` (testfixture reparerer eksternt modifisert fil eksplisitt før videre symlinktest), nytt `scripts/test-rc6e-recovery.php`.

## Testresultater

| Suite | Baseline | Cleanup |
|---|---|---|
| WSET total | 1400 | 1403 |
| Bestått | 1048 | 1053 |
| Feil | 92 | 90 |
| Hoppet over | 260 | 260 |
| MAL-12 total | 217 | 217 |
| Bestått | 215 | 215 |
| Feil | 0 | 0 |
| Hoppet over | 2 | 2 |

Fullført Node-testkjøring, sammenlignet faktiske feilede testnavn som multisett: ingen nye feil; bare Analytics SQLite- og versjonstesten forsvant fra feillisten. Ingen eksisterende Node-tester slettet. Nytt PHP-gjenopprettingsskript: 30/30 kontrollpunkter, reelle separate PHP-prosesser avbrytes midt i journalføring, verifiserer rollback, committed data, ukjent eksternt innhold, backup-integritet, aktive/fremmede låser, navnekollisjon og manglende kategori. Isolert fixture, simulert XML-leser. PHP samlet: seks skript fullført, 116 PASS; fem skript exit 77 (ytterligere 10 PASS i delvis gjennomført kontrakttest); ikke 126 fullt gjennomførte integrasjonstester. 28 PHP-filer lintet uten syntaksfeil. WSET transportfilens 8 tester bestått.

Chromium målrettet sammenligning: fem berørte elementer med alle beregnede CSS-egenskaper og geometri identisk ved 500, 750, 1000, 1280, 1600 px, med konstruert DOM og faktiske stilark. MAL renderSite for home/reviews med standarddata: identiske SHA-256 av serialisert resultat før/etter på no/en/es. Ikke full visuell akseptanse. Eldre operational dashboard-browser-test stopper på skjult prosjektvelger også i baseline. Analytics compact-browser-test ble avbrutt ved tidsgrense; ingen beståttstatus. Bevis vedlagt i qa-logs.

## Gjenstående godkjenning innen RC6-E

80 av baseline-feilene hadde manglende historiske testressurser, gamle importer eller oppstartssti; disse er ikke 80 verifiserte produktfeil, men dekningen må avklares. Av de 12 øvrige baseline-avvikene gjenstår 10. 260 skips uendret. PHP 8.4.24 i testmiljøet mangler DOM, XMLReader og curl. Node v22.16.0 er lavere enn deklarert minimum v22.23.4; package-lock.json mangler. Faktisk SSH/HTTPS/PHP/XML på kundens webhotell, installasjon og kjøring på Windows/Electron, reelle lisens- og tilgangstester samt full funksjons- og ytelseskontroll gjenstår. En ukjent lås etter avbrudd før gyldig fasebevis kan ikke overtas automatisk. Ingen påstand om komplett automatisk gjenoppretting under alle avbrudd.

Leveransen er for testing. Begge produktene må oppdateres i testmiljøet. MAL-12 har samme mal-ID og 1.0.74, men endret innhold; bruk separat testbibliotek eller kontrollert erstatning av gammel testmal, uten sletting av prosjektdata. Ingen ny utviklingsfase. Ikke FINAL før åpne godkjenningskrav er verifisert.
