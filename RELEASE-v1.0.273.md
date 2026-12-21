# WSET v1.0.273 – Complete System Verification (WP05 – del 2)

**Verifikasjonskandidat, ikke stabil produksjonsgodkjenning.** Basis WSET v1.0.272 og MAL-12 v1.0.91. Ingen nye funksjoner, PHP-endringer eller endringer i godkjent UI ut over versjonsnummer. F01–F53, 58 pipelines, 168 akseptansescenarier og beslutningsregister beholdt. Ingen punkter endelig lukket.

## Standard testkjøring
`node --test --test-concurrency=2 --test-reporter=spec --test-reporter=<recovery/V273/test-reporter.mjs> --test-reporter-destination=<logg> --test-reporter-destination=<jsonl> tests/*.test.mjs` (Linux, Node v22.16.0, 265 testfiler). 1635 totalt: 1275 bestått, 94 feilet, 266 hoppet over. v272: 1271/98/266. Alle 94 feil samsvarer ved filnavn og testnavn med tidligere feil. Fire tidligere feil består. Ingen programfeil er rettet i denne versjonen; de fire forbedrede resultatene skyldes korrigerte testkontrakter i tre filer. Originalene er bevart; ikke fjern/skjul testene. Totalt antall tester uendret.

* Konto: autentisert PIN-revoke er gjeldende kontrakt; uautentisert legacy-forget skal ikke kunne fjerne registrert PIN. Kontroll av UI, preload og handler.
* Toppmeny: eksisterende rettighetsstyrt Password Vault-knapp beholdes; utlogging kontrolleres mot faktisk kode med utvidet cache-nullstilling.
* Leverandørpolicy: verifiser at IPC delegerer til saveUnifiedSupplierSettings og at assertProviderSettings kjører før lagring; ikke krev kontrollen duplisert i IPC. Se TESTKONTRAKT-ENDRINGER.json.

## Separat verifisering
MAL-12 v1.0.91 `npm test`: 260 totalt, 252 bestått, 0 feilet, 8 skip. Samme gjeldende MAL-12, ingen patch.

13 historiske testfiler (liste i CURRENT-MAL-FIXTURES.txt) med WSET_TEST_NATIVE_TEMPLATE_ROOT satt eksplisitt til utpakket original MAL-12 v1.0.91: 78 totalt, 66 bestått, 0 feilet, 12 skip. Dette gir dekning for gjeldende mal, ikke for historisk v1.0.56. De 43 standardfeilene med manglende historisk fixture står fortsatt åpne; resultatene er ikke lagt sammen med standardtesten. Dekker blant annet logo, møbelpublisering, språk, media, prosjekttransaksjoner og malinnstillinger. Se separat logg.

6 Chromium-skript gjennomført med bestått exitkode: property-settings-v270-browser.py, unified-property-feed-v267-browser.py, smart-feed-operations-v268-browser.py, notification-center-v268-browser.py, account-bound-pin-v245-browser.py, password-vault-v242-browser.py. Faktisk renderer, kontrollerte IPC-dobler, ikke Windows/Electron. Se chromium-273.log. 

## Åpen overgangsrisiko T-F118
Diagnostikk med samme testfixture og faktisk lokale eldre XML-behandlingsfunksjoner (ikke produksjonsserver): `node --test tests/wp273-transition-diagnostic.mjs`. Tre isolerte tilfeller. Restriksjon: restricted=1, eksisterende ID beholdt og skjult. Salg→utleie: restricted=0, gammel salgsbolig ikke skjult, ingen køpost. New→Existing: restricted=0, gammel kategori beholdt, changed-post med bulkAction=null. Diagnostikken kontrollerer permanent ID og logger resultat; pass betyr ikke at statusregel er godkjent. Original feilende akseptansetest beholdt uendret. PHP cbpmFeedRestrictionPlan (server/property/repository/cbpm-repository.php) filtrerer bort ikke-salg og sjekker restriksjonsfelt, men ikke kategoriendring; cbpmFeedRun registrerer alle tilstedeværende ID-er før fraværsbehandling. Dette er kodeevidens, ikke faktisk PHP DOM-integrasjon. Endelig håndtering av boliger som fortsatt finnes med annen salgstype eller kategori må avklares og verifiseres før produksjonsendring. F12/F13/F26 åpne. Godkjent RedSP-regel om faktisk fravær = solgt er ikke endret. Ingen automatisk flytting eller ny ID introdusert.

## Samlet sporbarhet
Alle 58 pipeline-ID-er har en eksplisitt kobling til relaterte, faktisk kjørte testfiler i PIPELINE-EVIDENS-273.csv; dette er filnivådekning, ikke 58 gjennomførte ende-til-ende-pipelines. Tester kan være relevante for flere pipelines og skal ikke summeres. Alle 168 akseptansescenarier videreført med tidligere status. Individuelt avviksregister beholder alle 384 historiske avvik fra v271: 24 nå bestått, 94 feilet, 266 skip. 94 gjenstående: 43 historisk fixture, 30 eksport/API, 8 testharness, 6 manglende modul/filer, 5 uavklarte assertions, 1 feil ved testoppstart, 1 overgangsrisiko. Ikke antall programfeil.

## Blokkere / neste port
Node 22.16.0 under deklarert >=22.23.4; PHP CLI mangler DOM/XMLReader/cURL; faktisk Windows/Electron og webhotell ikke tilgjengelig. Historiske MAL/kommersielle signerte moduler og faktiske leverandørfeeder mangler. Ingen produksjonsdata berørt. WP05 kan ikke avsluttes, og stabil release candidate skal ikke godkjennes. Neste målrettede arbeid er å lukke overgangsrisikoen, gjenopprette 30 API-/8 harness-avvik med likeverdig dekning og gjennomføre gjenværende akseptansetester i støttet miljø. Ikke introduser nye funksjoner.

## SHA-256 originalpakker
WSET-Editor-v1.0.272-Regression-Test-Recovery-FULL-SOURCE.zip: a558e457d43701036373c34a9852d5d0086728ef0149a1cf3e633355dcad5582
WSET-MAL-12-v1.0.91-Transaction-Integrity-Recovery-FULL-SOURCE.zip: 802e1a5c4bf49538c6e35488f015f7d774563dca8a45617cfe930d7f7ab4a20f
