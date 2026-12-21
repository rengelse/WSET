# WSET v1.0.265 – Feed Configuration & Runtime Recovery

Korrigerende testkandidat etter v1.0.264. WP04 avventes. MAL-12 v1.0.90 forblir uendret; ingen ny PHP-patch eller malendring. Ikke produksjonsgodkjent.

## Korrigert lagringskontrakt
- Manuell via feed og Automatisk via WSET: lagre ønsket konfigurasjon lokalt først. Eventuell synkronisering med server gjøres separat. Ved manglende PHP-støtte/forbindelse lagres `settingsPending` og UI rapporterer utestående serverbekreftelse. Ingen rå transporthemmeligheter vises. URL, auth, kode, kategori og servereierskap beholdes.
- Automatisk på server: bekreftet `acquisitionModes`, `unifiedPublication`, `feedSettingsDeployment` og serververifisering kreves ved aktivering. En ny deaktivert kilde kan klargjøres lokalt uten at serverinnhenting aktiveres.
- Ved bytte fra cron til WSET: planlagt WSET-innhenting forsøker å bekrefte ventende konfigurasjon før kjøring. Ubekreftet modus sperrer registermutasjoner og konkurrerende automatikk. Installer/oppdater kilde bruker verifisert innstillingsoverføring; gjenoppta automatikk krever samsvarende bekreftet metode. En allerede aktiv ekstern cron kan fortsatt kjøre inntil serveren bekrefter overgangen; dette er ikke skjult som aktiv WSET-automatikk.
- Synkroniser nå i lokale metoder henter og validerer URL direkte før serverkontakt. Ved utilgjengelig/inkompatibel PHP før selve feedbehandlingen rapporteres lokalt validert antall og utestående serverbehandling. Ingen ny lokal XML-fil/backup. Usikkert utfall etter en skriveoperasjon rapporteres ikke som lokal suksess. Sammenligning og publisering krever fortsatt autoritativt serverregister og kompatibel PHP.

## F28 – Runtime
`propertyFeedCrypt` og `secureAvailable` flyttet til modulscope slik at supplierQueueView og IPC bruker samme faktiske kryptobinding. Ingen endring av krypteringskrav. Ny test bruker faktiske deklarasjoner og faktiske lesefunksjoner, ikke en injisert `propertyFeedCrypt`-parameter. Gyldig serversnapshot vises uten lokal XML; ventende metode gir lesbar, sperret kø. Ingen reell Electron oppstart i dette miljøet.

## Tester
Node 22.16.0 (under programmets minstekrav 22.23.4). Tre endrede JS-programfiler bestått node --check. 15/15 nye komponent-/handler-tester, med syntetiske XML-data, simulert safeStorage og PHP-transport. Full WSET: 1593 totalt, 1221 bestått, 106 feilet, 266 hoppet over. v264: 1578/1208/104/266. Alle 104 tidligere feil er fortsatt registrert, to nye feilende historiske tester: v260 gateway-test forutsetter en injisert enabled-override av en deaktivert kilde; ny kode bruker faktisk core-kilde og avviser deaktivert kilde (ny test). v252 forventer mod.assertProviderSettings(input,old) i main.cjs; samme validering er flyttet inn i core helper. Se regression-delta.txt. Ingen gamle tester endret. Full akseptanse og reell Windows/Electron, PHP/nettsted og leverandørfeed gjenstår. Ingen MAL-tester kjørt på nytt (uendret mal).

## Praktisk test før WP04
1. Installer WSET v265 over v264 eller bruk FULL. Behold eksisterende prosjekt og nettsted. Test først uten malbytte eller PHP-patch: velg Automatisk via WSET, Lagre innstillinger, naviger bort og tilbake. Gjenta Manuell via feed. Valget skal bestå selv hvis PHP mangler acquisitionModes.
2. Velg en lokal metode og Synkroniser nå: direkte feedhenting skal fungere; dersom server ikke kan bekrefte metode, vis lokalt validert antall og utestående serverbehandling. Ingen ny lokal XML-backup.
3. Oppdater kø. `propertyFeedCrypt is not defined` skal ikke forekomme. Med tilgjengelig verifisert serversnapshot skal køen vise boliger; ved utdatert PHP som ikke støtter readOnly snapshot eller lokal feedmottak, kan faktisk købehandling fortsatt kreve kompatibel eksisterende PHP-motor. Ingen krav om ny nettsidedesign. Kontroller serverens reelle API-støtte før eventuelt bruk av tidligere v90 PHP-patch. Ikke slett kilder eller register.
4. Kontroller at servermodus ikke aktiveres uten støtte, og at WSET/cron ikke konkurrerer. Ingen publisering uten eksplisitt godkjenning.

## Styringsregister
F01–F27, 58 pipeline-ID-er og 132 tidligere akseptansescenarier beholdt. F28 lagt til (P0), D12 godkjent presisering, fire nye delkontroller (136 scenarier). Ingen punkter endelig lukket. F27 er kun eventuell backup av egne annonser, ikke leverandørdata, ingen ny backupmodul. WP04 og WP05 avventes til reell praktisk kontroll.
