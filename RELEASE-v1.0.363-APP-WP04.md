# WSET Editor 1.0.363 — APP-WP04
## Full Application Language Verification & Regression
17. desember 2026

### Autoritativt grunnlag
WSET 1.0.362 Property Broker Assignment, full source ZIP.
SHA-256: 6d5376667a4e8e00f930b2809e72860d392e1cbfebc9eb679b7aa2600970ab9d.
Gjeldende MAL-12 v1.0.106 brukt som uendret testfixture.
SHA-256: 915ea022b6fb5050be7e44b8619fd6f367ee52e3d57c91095c50e106e2f62030.

### Endringer
- Språksøk gjennom 36 app-UI-filer: synlige HTML-tekster, attributter,
  dynamiske meldinger og eksplisitte toast-, bekreftelses- og feilbaner,
  inkludert main-prosessens presentasjonsmeldinger.
- 344 nye, gjennomgåtte statiske oppslag: 2536 → 2880. Inkluderer 327
  direkte identifiserte meldinger (85 renderer, 242 main) og 17 supplerende
  sammensatte/enkle visningstekster. Én ren console.error ble utelatt.
- 29 nye avgrensede dynamiske oppslag: 135 → 164. Særlig Analytics,
  språk/oversettelse, møbler, serverstatus og registertelling.
- Eksisterende 54 serverprofil-oppslag, samtlige tidligere 2536 statiske
  og 135 dynamiske oppslag er kontrollert identisk som registerverdier.
- Kjent WSET-feilmelding inne i Electron IPC-konvolutten oversettes i
  navngitte brukerrettede diagnosekontroller. URI/kanal, teknisk prefiks,
  ukjent leverandørtekst, stack trace og rådata endres ikke.
- Oppstartstittel bruker eksisterende avledede native-dialogprojeksjon,
  nå 57 oppslag, ikke en ekstra oversettelsesmotor.
- Tidsvisning siste registerlesing / serverkopi og diagnostikk benytter
  eksisterende display-only data-wset-ui-value med ISO-grunnlag. Fremdeles
  ingen endring i database- eller prosjektdata.
- Ny meglertildeling, boligbilder/plantegninger, manuell oversettelse,
  publiseringsstatus, eiendoms-/møbel-/utleiedata og tidligere funksjoner
  beholdes. Ingen CSS, MAL, engine, runtime, API, prosjektformat eller
  publiseringslogikk endret. Native startup-tittelen er eneste main-kodeendring.
- Fullstendige oppslag dokumentert i APP-WP04-APPLICATION-LANGUAGE-MAPPING.tsv,
  APP-WP04-DYNAMIC-LANGUAGE-MAPPING.json og APP-WP04-SUPPLEMENTAL-LANGUAGE-MAPPING.json.

### Verifisering
7 nye APP-WP04-tester består; 25 APP-WP01–04 direkte språktester består.
Hele aktive Node-suiten: 321 filer, 2051 testhendelser.
Baseline 320 filer: 1666 bestått, 75 feilet, 303 hoppet over.
Kandidat 321 filer: 1673 bestått, 75 feilet, 303 hoppet over.
Multimengde-sammenligning av filnavn, testnavn, utfall og skip-flagg viser
ingen tidligere tests endrede utfall; de sju ekstra testene består.
6 meglertildelingsregresjoner består, 1 PHP-regresjon skippet.
Packaging med korrekt MAL-fixture: 31 bestått, 0 feil, 1 skip.
Pakkeinventar og JavaScript-syntaks kontrollert.

### Avgrensning og resterende verifikasjon
Dette er en ferdig kildekodeleveranse for APP-WP04-kandidaten, ikke attest
på 100 % språklig dekning eller en godkjent produksjonsinstallasjon.
75 feil er reprodusert i baseline og kandidaten. Blant dem er manglende
PHP, historiske fixture-/kontraktsassertions, eldre teststubber og
serverpubliserings-/installasjonstester; ikke alle er miljøfeil.
303 skip skyldes eksisterende testbetingelser og teller ikke som bestått.
Alle 200 separate nettleserskript er inventarisert, men ikke avviklet:
forsøk på reell Chromium-test stopper fordi Chromium-binæren mangler.
Separat renderer-verifikasjon stopper fordi QuickJS WebAssembly-runtime
ikke er installert. Ingen Windows NSIS-bygg, ekte Electron-vinduer,
serverpublisering eller tredjepartsmoduler i levende miljø er verifisert.

Resterende manuelt kontrollpunkt: ukjent ekstern modulmetadata og rå
leverandørfeil skal beholdes; OS-styrte dialogtekster følger OS.
Noen eldre sammensatte numeriske visninger (særlig Analytics-diagrammer,
kødetaljer og leverandørhistorikk) og uøvde dynamiske feil-/statusbaner
krever fremdeles visuell gjennomgang i installert applikasjon.
Ikke legg inn tilfeldige automatiske oversettelser eller endre datainn-
hold for å dekke slike tilfeller.

### Kjør selv
npm run test:app-language-wp04
npm run test:app-language-wp01
npm run test:app-language-wp02
npm run test:app-language-wp03
node scripts/run-active-tests.mjs --mal-root <utpakket-MAL-12-v1.0.106> --mal-archive <MAL-12-v1.0.106.zip> --report-dir <rapportmappe>

Installer eller bygg i eget rent WSET-kildetre med ordinær npm run dist.
Behold MAL-12 v1.0.106. Ingen separat oppgradering av Property Service
eller Translation Engine som følge av denne arbeidspakken.
