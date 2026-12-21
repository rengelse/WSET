# WSET v1.0.275 – Active Test Suite Consolidation

Verifikasjonskandidat, ikke produksjonsgodkjenning. Basis WSET 1.0.274; MAL-12/PHP 1.0.91 uendret. Ingen produksjonslogikk eller UI-endring, kun versjonsmerking, testkontrakter, testkjøring og dokumentasjon.

## Testresultater
| Kjøring | Totalt | Bestått | Feilet | Skip |
|---|---:|---:|---:|---:|
| v274 opprinnelig | 1638 | 1286 | 82 | 270 |
| v274 med MAL-12 1.0.91 | 1638 | 1341 | 39 | 258 |
| v275 med identisk MAL-12 1.0.91 | 1666 | 1382 | 26 | 258 |

Samme MAL-grunnlag for de to siste kjøringene; kontrollert byte-for-byte mot original MAL-12 1.0.91 FULL ZIP, SHA256 802e1a5c4bf49538c6e35488f015f7d774563dca8a45617cfe930d7f7ab4a20f. 43 færre feil ved korrekt testgrunnlag; 13 ytterligere færre etter testrevisjon. Ingen nye feil i sammenligningen. Testantallet øker ved gjenopprettede filer; ikke direkte likt antall individuelle krav. Alle 26 gjenværende feil er filoppstartsfeil. 258 hoppede tester er ikke bestått. Seks Chromium-skript bestått med simulert IPC, ikke reell Electron.

## Konsolidering
12 testfiler og én testhjelper revidert; originalene bevart byte-for-byte. Eksplisitt inventar med 265 Node-testfiler, 152 separate nettleserskript og 42 andre skript/hjelpefiler. npm test -- --mal-root "<utpakket MAL-12 v1.0.91>". npm run test:inventory. Testkjøring validerer inventar og MAL-metadata ved eksplisitt malrot; den aktuelle malens bytes ble kontrollert separat. Ingen automatisk eksklusjon av gjenværende feil. Historiske layout- og rendererkrav erstattet innen reviderte filer; historisk kompatibilitet ikke bekreftet. Se TESTKONTRAKT-ENDRINGER.json.

## Audit
53 forbedringspunkter, 58 pipelines, 168 akseptanser. D12 var dobbeltført i v274. Opprinnelig lokal innhentingskonfigurasjon beholder D12; boligkategori/utleie får D18. Ingen endring i beslutningsinnhold. Ingen migrering New/Used eller salg/utleie, fremtidig utleie separat. F22 og øvrig E2E-akseptanse forblir åpne. Historisk avviksregister bevart med v275-felter; aktuell snapshot separat. Pipeline-evidens er relatert filnivå, ikke full E2E.

## Begrensninger
Linux Node v22.16.0 (krav >=22.23.4); PHP uten DOM, XMLReader, cURL. Manglende signerte modulpakker og eldre testgrunnlag. 26 blandede legacy/gyldige testfiler krever videre gjennomgang; 258 skip. Kun seks av 152 nettleserskript kjørt; ingen reell Windows/Electron- eller webhotellverifikasjon. PHP-motoren ikke endret; full MAL/PHP-regresjon ikke gjentatt i denne versjonen. Ingen auditpunkt endelig lukket.
