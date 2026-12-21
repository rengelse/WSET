# WSET v1.0.272 – Regression & Test Recovery (WP05 – del 1)

Basis: WSET v1.0.271 og uendret MAL-12 v1.0.91. Ingen nye funksjoner, UI-endringer (unntatt versjonsnummer), PHP-endringer eller nye leverandørregler. F01–F53, 58 pipelines, 168 akseptansescenarier og alle beslutnings-ID-er videreført. Ingen forbedringspunkter endelig lukket.

## Korrigert programfeil
`designer/core/local-property-catalog.mjs`: offentlig forhåndsvisning brukte leverandørdato selv ved eksisterende operatørendring. Nå `operatorModifiedAt ?? sourceModifiedAt ?? ''`, i samsvar med PHP `cbpm-repository.php` og `json-catalogue.php`. Den uendrede STEP4-testen i `property-register-initialization-v236.test.mjs` består. Ingen endringer i faktisk serverregister.

## Testkontrakter
12 testfiler revidert; 19 tidligere feilende tester består. Originale bytekopier i `recovery/V272/original-tests`. Se `TESTKONTRAKT-ENDRINGER.json` for begrunnelse. F25: fysisk import skal avvises, testfixture via URL-fetcher. F29: kjøvalg uavhengig av innhentingsmetode; kontroll ved handling. F41: ingen registerreparasjon ved oppstart. F50: lokal tilkoblingstest kan skrive kun historikk, kilde og register uendret. F22: testdobler returnerer faktisk PHP-identitet. Daglig intervall, eksisterende salgsfilter, isolert eiendomsfilpublisering og presis PHP-diagnostikk samsvarer med nåværende kontrakter. Ingen test er fjernet, deaktivert eller markert skip for å oppnå grønt resultat. Testene for gamle filimport- og oppstartsregler tester nye godkjente regler. Lokal gateway-test bruker grensedobbel; ikke full IPC/Electron-kjøring.

## Verifisering
Standard full Node-suite (samme utvalg som v271): 1635 totalt, 1271 bestått, 98 feilet, 266 hoppet over. v271: 1635 / 1251 / 118 / 266. Alle gjenværende feil matcher baselinefeil; 20 av de 118 består nå. 1 bekreftet programfeil, 19 testkontrakter. Ingen nye feil i denne kjøringen. Node 22.16.0, Linux; under deklarert minimum. Full logg og maskinlesbar rapport vedlagt.

Separat test med faktisk tilgjengelig MAL-12 v1.0.91 som nåværende fixture: `WSET_TEST_NATIVE_TEMPLATE_ROOT=<utpakket MAL-12 v1.0.91> node --test tests/project-transaction-native-v1.0.142.test.mjs tests/project-transaction-v1.test.mjs`: 42 totalt, 22 bestått, 0 feilet, 20 skip. Dette er ikke historisk MAL-12 v1.0.56 eller Windows/Electron. Alle program-/malfiler i fixture er byteidentiske med original ZIP; separat oppdateringsmanifest manglet i den utpakkede arbeidsmappen. Ikke bland disse tallene inn i standardkjøringen. Tester utført på isolerte lokale kopier, ingen produksjonsdata endret.

## Gjenstående
384 baselineavvik individuelt registrert i TESTAVVIK-272.csv. Klassifisering av umiddelbar feilårsak/skip, ikke full rotårsaksanalyse: 98 feilet (43 historiske fixtures, 30 eksport/API, 6 manglende modul/filer, 8 harness, 9 uavklarte assertions, 1 oppstartsfeil, 1 åpen overgangsrisiko). 266 skip (195 fixture/miljøbetingelser, 64 uavklarte guards, 6 eksplisitte skipbegrunnelser, 1 plattform). Historiske fixture-versjoner skal ikke erstattes i stillhet. Flere filer feiler før enkeltstående tester registreres; 98 er rapporterte testfeil, ikke et antall programfeil. Manglende testfiler/API-kontrakter må migreres med likeverdig dekning. Særlig åpen risiko: eldre test av restriksjon, salg→utleie og kategoriendring feiler; PHP filtrerer ikke-salg i restriksjonsplan. Faktisk serveratferd ved disse overgangene må verifiseres før eventuell endring. Ingen endring i godkjent RedSP-solgtregel.

F17, F18, F19, F24 og F11 åpne. PHP DOM/XMLReader/cURL, støttet Node, signerte moduler, historiske maler, faktisk Windows/Electron, Mediaelx MLS og ekte leverandørfeed mangler fortsatt for full integrasjonsakseptanse. Ingen PHP-patch. v272 er testkandidat, ikke stabil produksjonsgodkjenning. Neste steg WP05 del 2 med videre testrevisjon og reell ende-til-ende-kontroll; ikke erklær stabil før alle kritiske punkter er verifisert.

## SHA-256 basis
WSET-Editor-v1.0.271-Transaction-Integrity-Recovery-FULL-SOURCE.zip: 3c2811f87904af21c405b27411b46d19c3c5ab31753f41f06662aab4cc669c7f
WSET-MAL-12-v1.0.91-Transaction-Integrity-Recovery-FULL-SOURCE.zip: 802e1a5c4bf49538c6e35488f015f7d774563dca8a45617cfe930d7f7ab4a20f
