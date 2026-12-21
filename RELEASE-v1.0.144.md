# WSET v1.0.144 – Regression Coverage & Asset Version Integrity

Status: testkandidat. Basis: den leverte FULL-SOURCE ZIP v1.0.143. Formål: videreføre gjenstående F05 og F03, uten endring av nettsidedesign, modulkontrakter eller gjeninnføring av gammel renderer. Ikke en komplett lukking av revisjonen.

## F05 – Gjenopprettet testdekning

Ti historiske testfiler som tidligere stoppet med importfeil, er migrert. Testnavn og opprinnelige funksjonskrav er beholdt med følgende dokumenterte tilpasninger til native arkitektur:

| Fil | Migrering / krav |
|---|---|
| `brand-placement-v1.0.132.test.mjs` | Native MAL-12 renderer for uavhengige logoplasseringer, alle aktive sider og språk. |
| `workspace-rc18.test.mjs` | Native binding i Preview og faktiske WSET-ressurser fra loopback-server; historiske helse- og prosjektasserts beholdt. |
| `media-replacement-rc30.test.mjs` | Native rendering av endrede mediareferanser; validering, varianter, metadata og undo/redo beholdt. Sharp-test fortsatt avhengig av Sharp. |
| `media-lifecycle-rc31.test.mjs` | Native rendering, frakobling, beskyttelse av obligatorisk media, kildefilbevaring og undo. |
| `template-versions-rc53.test.mjs` | Native layout v2 og renderkontrakt v2 for versjonslogikk. Konstruerte konfliktarkiver har samstemt package- og malversjon. Full maloppdatering/rollback krever produksjons-QuickJS; tidligere forsøk er bevart i målrettet logg. |
| `standalone-core-v1.test.mjs` | Uten aktiv mal avvises rendering. Tom eiendomsvisning kontrolleres med MAL-12s faktiske lokaliserte tommelding, ingen demokort. Faktisk native arkiv for import, demo og template-export. |
| `project-transaction-v1.test.mjs` | Faktisk MAL-12-kildegraf i midlertidig prosjekt, med historiske prosjektdata; samtidige saves, ekstern revisjon, feed rollback, uavhengig kopi, lenkebeskyttelse, sesjonsguard. Native VM kun i eksplisitt testbinding. |
| `template-contract-rc44.test.mjs` | Eksplisitt identitet, validering, konflikt og avvisning av manglende native kontrakt. Template-roundtrip tar hensyn til allerede definert fjerning av prosjektspesifikke data ved template-export; prosjekt-roundtrip krever separat prosjektarkiv. |
| `module-discovery-v1.test.mjs` | Native metadata for uavhengig signert modulkatalog, status og aktivering. Historisk kombinasjonstest trenger eksakte modularkiver. |
| `assistant-signed-release-v1.test.mjs` | Signering, godkjenning, versjonsvalg, tilbakeføring og ABI testes i støttet kompatibilitetsmodus. Ny eksplisitt negativ assert for universell testmodus som ikke er autorisert av native renderer. Dette er ikke en bekreftelse på gammel universell testmodus. Historisk kombinert eksporttest står igjen. |

Ingen testfiler er slettet. Historiske importfeil telles av Node som én feil per blokkert fil, ikke som alle underliggende tester. Når disse filene åpnes, blir både beståtte og hoppede deklarasjoner synlige. Derfor er tallene fra ulike versjoner ikke direkte sammenlignbare som prosentvis funksjonsdekning. Krav som trenger manglende arkiver/dependencies regnes ikke som verifisert. Den eksisterende `nativeTest`-hjelperen krever en faktisk MAL-12-fixture, og bruker en eksplisitt test-only Node VM; dette er ikke en fallback i produksjon.

## F03 – Direkte ressursversjonering, delvis rettet

- `designer/core/publication-asset-versions.mjs`: gjenbruker normalisert lokal ressurslokasjon fra `publication-markup.mjs`, også for relative HTML- og PHP-shell-referanser. Kontrollerer actual byte-hash for lokale CSS/JS/MJS under assets.
- Beholder eksisterende URL-sti, ordinære query-parametere og fragment. Reservert `wsetv` erstattes entydig; HTML-ampersand normaliseres. Øvrige tvetydige HTML-entiteter i query avvises fremfor å omskrives feil; bruk URL-prosentkoding. Signerte/dynamiske URL-parametere med krav til eksakt querystreng er ikke spesialtestet.
- Publiseringsdokumenter og manifest endres først når hele direkte ressurskontrollen er gjennomført. Ingen endring i de signerte ressursbytene. Eksterne URL-er holdes utenfor.
- Nye tester: relativ referanse med query/fragment, manglende lokal ressurs, eksterne URL-er, reserverte duplikater, ingen delvis dokumentmutasjon, numeriske ampersand-entiteter og bevart fragment-escaping. De første to feiler mot v1.0.143 og består etter retting.
- **F03 er ikke lukket:** transitiv CSS/JS-ressursgraf, faktisk cacheoppførsel på webhotell, Security-modulens separate ressursbehandling og egendefinerte dynamiske ruter er ikke endelig verifisert. Ingen omskriving av CSS/JS-modulinnhold, og ingen endring i Security-modulens ansvarsområde.

## Miljø og reproduksjon

Linux, Node 22.16.0, npm 10.9.2. PHP tilgjengelig. Deklarert Node-minimum i prosjektet er 22.23.4. Produksjons-QuickJS og Sharp er ikke installert. Ingen installasjon av avhengigheter eller nettverkspublisering gjennomført. Full test er kjørt både standard uten ekstra fixturer og med de samme fem native/demo/modul-fixturene som v1.0.143. Bruk de opprinnelige arkivene fra v1.0.142-handover:

- WSET_TEST_NATIVE_TEMPLATE_ROOT: utpakket MAL-12 v1.0.56.
- WSET_TEST_NATIVE_TEMPLATE_ZIP: original MAL-12 v1.0.56 ZIP.
- WSET_TEST_RENTAL_FOLDER: utpakket utleiedemo, storage/imports/Property/Rentals.
- WSET_TEST_FURNITURE_DEMO_ZIP: CBPM-Furniture-Demo-Collection-v1.1.0.zip (ikke PRIVATE-UPLOAD).
- WSET_TEST_PRIVACY_130_ZIP: Privacy-Cookie-Consent-v1.3.2-MODULE.zip (historisk variabelnavn).

Kjør `npm test`. Ny isolert regresjon: `node --test tests/asset-version-paths-v1.0.144.test.mjs`. Ved Windows-/produksjonsakseptanse må faktisk deklarert Node, Electron, QuickJS, Sharp, Astro og de riktige signerte modularkivene brukes. Full Source inneholder ikke node_modules eller eksterne kommersielle nettmaler. Ingen Windows-installer bygget.

## Sluttresultater

| Kjøring | Bestått | Feil | Skip | Totalt |
|---|---:|---:|---:|---:|
| v1.0.143, uten ekstra fixturer | 471 | 62 | 152 | 685 |
| v1.0.143, med tilgjengelige fixturer | 502 | 46 | 137 | 685 |
| v1.0.144, uten ekstra fixturer | 498 | 77 | 171 | 746 |
| v1.0.144, med tilgjengelige fixturer | 557 | 36 | 153 | 746 |
| v1.0.144, isolert F03-regresjon | 5 | 0 | 0 | 5 |

Alle 36 feil i fixturkjøringen er en delmengde av de 46 opprinnelige importfeilene. Ingen nye registrerte testfeil i denne kjøringen. De 41 øvrige feilene i standardkjøringen oppstår uten native testfixture; dette inkluderer 16 fra v1.0.143 og 25 nå synliggjorte testdeklarasjoner. Standardkjøringen er ikke grønn. Antall skips øker fordi flere underliggende deklarasjoner nå registreres; de er ikke godkjent. Se testloggene og det oppdaterte registeret.

## Åpne arbeidsområder

F05: migrer resterende 36 importfeil og vurder de 153 faktiske skip-betingelsene. Fullfør matrise over historiske funksjonskrav. F03: fullfør den transitive ressursgrafen og Security-paritet. Tidligere åpne/avgrensede funn F02/F04/F10/F11/F12/F14/F16/F17/F19 og R01/R02 er ikke lukket av dette arbeidet. Full produksjons-QuickJS, Astro, Electron, Windows, modul- og webhotellakseptanse gjenstår. Ingen produksjonsgodkjenning.
