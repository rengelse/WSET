# WSET v1.0.25 – Avsluttende lokal akseptanse

**25.11.2026 · WSET Core · Baseline v1.0.24**

## Beslutning

Lokal stabiliseringsleveranse / release candidate for Windows- og hostingakseptanse. Ikke en produksjonsgodkjenning. Alle syv planlagte korrigeringsfaser er gjennomført på implementeringsnivå, men flere opprinnelige funn er delvis korrigert eller fortsatt åpne i faktisk kjøremiljø. Ingen nye maler, moduler eller globale designendringer.

## Endringer og reproduksjon

- FA-032 (P2, reproduksjon): prosjekt-/modul-/publiserings-ZIP-parser og lokal sikker stiresolver godtok Windows-ugyldige filnavn. Felles `isPortablePathComponent` i `designer/core/safe-project-path.mjs` validerer reserverte enhetsnavn (inkl. superscript COM/LPT), kontrolltegn, ugyldige tegn, punktum/mellomrom til slutt. `project-archive.mjs` bruker samme kontrakt ved lesing og skriving. Ingen endring i reglene for manuell administrasjon av remote Linux-filer.
- FA-033 (P1, reproduksjon): `designer/core/project-storage.mjs:excluded` sammenlignet private filnavn case-sensitivt. `.ENV`, `.Env.local`, `Credentials.JSON`, `ID_RSA`, `.Secret-local` og `project/Backups/` ble ikke konsekvent utelatt fra kopi. Nå sammenlignes små bokstaver; originalen beholdes. Dette er et avgrenset filter for kjente private navn, ikke generell deteksjon av hemmeligheter i alle filer.
- FA-034 (P2, kodeforsterkning): `readSafeProjectFile` kontrollerte filstørrelse før `readFile()` og etterpå; en voksende fil kunne allokere mer enn grensen. Ny lesing fra validerte størrelse, posisjonert lesing og kontroll av stat etter lesing. Race med en ekstern prosess er ikke fullstendig eliminert. Ingen særskilt deterministisk samtidighetsreproduksjon av dette avviket; vanlig korrekt/overskridende lesing testet.
- `tests/final-acceptance-v1.test.mjs`: tre testscenarioer, alle feilet før runtime-endringene og alle bestod etterpå. Versjon oppdatert i package.json og statuslinjen. Ingen ny runtime-modul, ingen avhengighetsendring. Historiske tester og filer beholdt.

## Revidert funnregister (originale 31 funn)

**L** = retting kontrollert lokalt, ikke nødvendigvis produksjonsakseptert. **D** = delvis / eksplisitt avgrenset. **Å** = åpent. Kodebaner relative til `designer/`; navngitte testfiler relative til `tests/`. Regresjon kjørt på v1.0.25. Kodehenvisning er implementasjon; testresultat verifiserer kun testens omfang. Denne oppfølgingen er rettet mot de opprinnelige funnene og endringene, ikke en garanti for at alle kodelinjer og alle tilstander er gjennomgått på nytt.

| ID | Status | Kodegrunnlag og lokal kontroll | Gjenstående akseptanse / avgrensning |
|---|---|---|---|
| 001 | L | `core/preview-range.mjs`, `core/preview-server.mjs`; `preview-media-v1.test.mjs` kontrollerer 200/206/416, HEAD, eksakte byte | Reell MP4/WebM-dekoding og spoling i Electron |
| 002 | D | `core/hero-video.mjs`, `core/video-container.mjs`; gyldige klipp, falske signaturer og truncation i preview-medietest | Strukturkontroll er ikke full kodekdekoding; faktisk avspilling |
| 003 | L | `core/media-catalog.mjs`, `core/media-references.mjs`; importert og eksisterende video i katalog, referanser og undo | Visuell mediearbeidsflyt i Electron |
| 004 | D | `ui/app.js`, `core/preview-server.mjs`; HTTP-/modelltest og revisjonskontroll | Fortsatt iframe-navigasjon, faktisk oppdateringslatens, flimring, scroll og video-state |
| 005 | L | `main.cjs`, `preload.cjs`, `core/project-operation-gate.cjs`; sesjons- og overgangsvakter i `project-transaction-v1.test.mjs` | Reell IPC og handlinger ved prosjektbytte |
| 006 | L | `core/renderer-runtime.mjs`, `core/template-contract.mjs`; ny rendereridentitet og capabilities i `template-module-contract-v1.test.mjs` | Ny rendererimplementasjon krever betrodd Core-adapter |
| 007 | D | `core/assistant-industry.mjs`, `core/assistant-universal-publication.mjs`, `core/website-generator.mjs`; offline AI-eksport og PHP runtime load | Produksjonsmodus fortsatt sperret; reell dialog og eiendomssøk |
| 008 | L | `core/preview-homepage.mjs`, `core/preview-server.mjs`, `core/local-property-catalog.mjs`; lokal HTTP/API og dynamiske maler | Faktisk nettleserinteraksjon med lokal data og feilstater |
| 009 | D | `tests/` utvidet med nye reproduksjoner og integrasjoner; 385 tester | 16 hoppet over, Windows/hosting/AI/E2E ikke dekket |
| 010 | L | `core/safe-project-path.mjs`, `core/preview-server.mjs`; lenker og ugyldige stier avvises, FA-032 | Windows junction/reparse og TOCTOU mot eksterne prosesser |
| 011 | L | `core/preview-server.mjs`, `core/preview-editor-map.mjs`; API og CSP for Interactive-alias i performance-test | Native MapLibre, tile-nettverk, kartinteraksjon |
| 012 | D | `core/media-library.mjs`, `core/editor-history.mjs`; copy-on-write med injisert bildeprosessor | Native Sharp-test hoppet over; reell visuell undo/discard |
| 013 | L | `core/project-storage.mjs`, `core/save-recovery.mjs`; P0: konkurrerende save, ekstern prosess, immutable capture, rollback; ti maler | Windows-låsing, fysisk strømbrudd, alle UI-operasjoner |
| 014 | L | `core/project-storage.mjs`; validert staging, avvisning av lenker, FA-033 case-varianter | Windows filsystem og faktiske eksterne endringer |
| 015 | L | `core/project-integrity.mjs`, `main.cjs`; innholdsfingerprint, arkivdigest, endret media/PHP/feed/modul og stale eksport | Faktisk produksjonsbygg, alle inputtyper og avbrudd |
| 016 | D | `core/publication-transaction.mjs`, `core/server-manager.mjs`; staging, integritet, rollback, disconnect-journal, lokal transport | Ikke atomisk aktivering av hele nettstedet; reell FTP/SFTP/FTPS, automatisk rollback etter reconnect gjenstår |
| 017 | L | `core/publication-transaction.mjs`; eierskapsbasert fjerning og bevaring av ukjente/eksternt endrede filer | Live hosting; eldre filer uten manifest fjernes ikke automatisk |
| 018 | L | `core/project-recovery.mjs`, `core/save-recovery.mjs`, `core/media-recovery.mjs`; sjekksum, backup/restore med ti maler, journal, karantene | Ikke full arbeidsområdebackup, fysisk strømbrudd, faktisk Windows restore |
| 019 | D | `core/build-trust.mjs`, `core/website-generator.mjs`; build approval, scripts/lifecycle/config/lockfile-validering | Betrodd kode kjører som OS-bruker, ingen sandbox. Avhengighetslåsing og ekte Astro-bygg åpne |
| 020 | Å | `package.json` uten package-lock.json; npm audit --offline --omit=dev feiler ENOLOCK | Nettverkstilgang og verifisert dependency tree, full sikkerhetsaudit og native build |
| 021 | L | `core/project-archive.mjs`, `core/safe-project-path.mjs`; CRC, grenser, lenker, motstridende header, FA-032/034 | Faktiske store arkiver og Windows-ressursbruk |
| 022 | D | `core/local-property-feeds.mjs`, `core/property-xml.mjs`; tom snapshot lokalt etter bekreftelse, eksport sperret | PHP/serverkontrakt avviser tom feed, skal ikke omgås |
| 023 | D | `core/local-property-catalog.mjs`, `core/local-property-feeds.mjs`; ukjent type avvises, ikke salg i preview | Server-PHP og live-data må verifiseres separat |
| 024 | L | `core/local-property-feeds.mjs`; eksplisitt oppdatering av eksisterende kilde, stabil ID og dublettkontroll | Reelle leverandørfeeds og automatisk serveroppdatering |
| 025 | D | `core/project-dashboard.mjs`, `core/project-lifecycle.mjs`; forbedret status; cover fortsatt forsidebilde | Faktisk nettstedssnapshot ikke implementert (bevisst avgrensning) |
| 026 | D | `core/folder-template-library.mjs`, `core/local-property-catalog.mjs`, `core/project-integrity.mjs`; cache/eviction/identitet og streaming | Representativ Windows CPU/RSS/oppstart/preview-latens; tidligere benchmarks var delmålinger, ikke ny benchmark i denne runden |
| 027 | D | `core/application-updater.cjs`, `core/release-integrity.cjs`, `scripts/verify-release.mjs`; hash, tampering, metadata og install-prep | Faktisk Windows installer, utgiver/signatur, omstart; differential fortsatt deaktivert |
| 028 | L | `main.cjs:criticalOperation`, `core/project-operation-gate.cjs`; close/update-vakter og overgangstest | Reell Electron avslutning, avbrudd og omstart |
| 029 | D | `core/module-library.mjs`, `core/module-management.mjs`; immutable ref og prosjektspesifikk aktivering av actual v2.0.0 | Ukjente modultyper avvises; generell adapter må etableres ved behov |
| 030 | D | `core/locale-contract.mjs`, `core/translation-engine.mjs`, `core/translation-content.mjs`; språk, chunking og placeholder-kontrakt | Faktisk Ollama/TranslateGemma, språkpar og AI-dialog |
| 031 | L | `core/assistant-industry.mjs`; prosjektbransje adskilt fra malprofil, Generic Business offline-test | Bransjespesifikke nye datasett ikke implementert; produksjonsdialog |

## Utgivelseskrav

1. Windows x64 med støttet Node >=22.23.4. Installer avhengigheter, kontroller `npm audit` (inkl. dev), vurder funn, lagre kontrollert lockfile og bruk `npm ci` for reproduserbar bygging. Kjør `npm test`, `npm run dist`, `npm run verify:release`. Ikke publiser ved uavklarte kritiske avhengigheter. Vurder Authenticode og utgiververifisering separat. Installer og oppgrader kun i isolert testmiljø først.
2. Test tom installasjon, import av ti maler og separat AI-modul; opprett prosjekter, rediger tekst/bilder/video, angre/gjør om, lagre/åpne, flytt workspace, kopier/slett/backup/restore, prosjektbytte under operasjoner. Bruk faktisk Sharp, Chromium/Electron og ekte mediefiler. Kontroller alle plattformstørrelser og kartinteraksjon. Mål CPU/minne/oppstart/preview-latens og installer-footprint. Test avbrudd/oppdatering med ulagrede endringer. Ikke bruk aktive kundeprosjekter.
3. Bygg faktisk Astro-nettsted, test på disponibelt PHP 8.3+ webhotell med XMLReader/DOM, MySQL/MariaDB, cron, SMTP. Bekreft FTP/SFTP/FTPS, stale/foreign filer og rollback ved avbrudd. Pause cron/vedlikeholdsmodus under aktivering. Løs tom XML/ukjent tilbudstype i serverkontrakten før sperre kan fjernes. Kjør reell REDsp, oversettelse og Smart Assistant-dialog med alle maler. Universell produksjonsmodus forblir sperret.
4. Bevar 16 skip som åpne. Eksplisitt dokumenter beslutning om historiske fixtures som ikke lenger er relevante. Ikke bruk offline eksport som bevis på produksjonsbygg. Se også `RELEASE-ACCEPTANCE-v1.0.24.md` for mer detaljert operasjonell sjekkliste.

## Testmiljø

Linux, Node 22.16.0 (under deklarert minimum), PHP 8.4.24 CLI uten XMLReader/DOM. Electron, Sharp og Astro-produksjonsavhengigheter ikke installert. `npm audit --offline --omit=dev` ga ENOLOCK. Ingen full Windows-installering, ekte browser-/Electron-kjøring, hosting eller AI-modellkjøring. Ingen ny nettbasert CVE-kontroll. Testene er avgrenset til lokale data og simulerte transport-/runner-grensesnitt der beskrevet.

## Resultater fra sluttkjøring

- 385 regresjonstester: 369 bestått, 0 feilet, 16 hoppet over. Tre nye tester, 0/3 før retting og 3/3 etter.
- 124/124 JavaScript-runtimefiler syntaks; 154/154 designer-filer samsvarer med eksplisitt installasjonsmanifest (ikke ferdig ASAR/installer).
- 99/99 unike PHP-filer (263 forekomster i maler og modul) syntaks.
- 10/10 maler, 1 430/1 430 identiske HTML/title/description-kombinasjoner og HTTP 200, ingen mapping-feil. Ferske standardprosjekter, ikke alle mulige innstillinger.
- 11/11 offline Smart Assistant-eksporter, inkl. Generic Business, med faktisk PHP snapshot-load. Injisert offline-runner, ikke live dialog.
- 10/10 offline nettstedseksporter/publiseringer med lokal servermodell, byteidentiske offentlige filer, bevaring av serverkonfigurasjon/leverandørdata og separat XML/statusoppdatering. Ikke ekte FTP/SFTP.
- Funnregister: 16 lokalt korrigert, 14 delvis/avgrenset, 1 åpent. Ingen likestilles automatisk med produksjonsakseptert.

### Hoppede tester (eksakt loggutdrag)

```text
ok 24 - Original published archive: update all existing public configurations and verify hashes # SKIP
ok 25 - Original module import and actual offline HTTP preview # SKIP
ok 87 - Sharp creates variants and preserves original, old files and project property images (optional dependency) # SKIP Sharp not installed
ok 93 - Modul-ZIP importeres uavhengig av nettstedet; nyeste godkjente versjon velges # SKIP Historiske modul-ZIP mangler
ok 94 - Forhåndsvisning henter widget fra modulbiblioteket og aldri prosjektkopier # SKIP Modul-ZIP eller nettstedskilde mangler
ok 95 - Prosjekt-ZIP og mal-ZIP kan åpnes uten å ha Smart Assistant inne i nettstedet # SKIP Nettstedskilde mangler
ok 96 - Godkjent separat module ZIP har forventet manifest og kildefiler # SKIP Historisk modul-ZIP mangler
ok 129 - Native Sharp: real pixel crops remain different and undo-safe # SKIP Sharp is not installed in this test environment
ok 147 - Actual supplied project ZIP imports and re-exports without losing files # SKIP
ok 209 - RC34 real image conversion, private storage and unchanged original # SKIP
ok 281 - Komplett prosjekt-ZIP kan eksporteres, importeres, redigeres, lagres og eksporteres igjen # SKIP
ok 282 - Mal-ZIP utelater XML og lokale eiendomsbilder; prosjekt-ZIP beholder dem # SKIP
ok 283 - Forhåndsvisning med importert prosjekt viser ansatte og bildefiler uten å kjøre Astro # SKIP
ok 284 - Utrygg ZIP-sti blir avvist uten filutpakking # SKIP
ok 309 - Actual legacy project: import, reopen, save as and export preserve identity and data # SKIP
ok 374 - Actual uploaded website renderer matches trusted adapter for every active static page/language # SKIP
```
