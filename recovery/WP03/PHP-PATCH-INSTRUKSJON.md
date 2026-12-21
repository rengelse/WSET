# MAL-12 v1.0.90 – koordinert PHP-patch for WP03 og kaldstart-kø

For test av eksisterende installasjon fra v1.0.89 (eller v1.0.88 etter kontroll av kompatibilitet). Ikke installer en ny designmal. Ikke last opp ZIP som nettsted. Kun PHP-programfiler; ingen XML, register, egne annonser, media eller innstillinger.

1. Stans cron og WSET-automatikk, påse at ingen feedtransaksjon pågår. Ta kopi av de tre PHP-programfilene (ikke leverandørdata). Bruk isolert testmål.
2. Under faktisk kontorot erstatt app/properties/cbpm-sync-lib.php og app/properties/cbpm-repository.php. Under faktisk webrot erstatt api/property/cbpm-admin.php. WEBROOT er en plassholder. Gjør samlet vedlikeholdsoperasjon, ikke miks gamle og nye PHP-filer under kjøring.
3. php -l på alle tre filer. Kontroller autentisert serverstatus i WSET, korrekt domene og støtte for unifiedPublication, acquisitionModes, feedSettingsDeployment, feedStateIntegrity. Ingen tilgangsnøkler skal deles.
4. Start WSET v264 mot samme testprosjekt. Test Hent serverens importkø før ny innhenting; deretter bytte Server→WSET og lagre, Synkroniser nå. Kontroller at serverens leverandør-ID, URL og eksisterende register beholdes. Test begge kategorier. Ingen nye boliger publiseres automatisk. Kontroller faktiske priser, egne annonser og RedSP-status før ordinær drift.
5. Hvis ingen feed vises, ikke slett kilder eller nullstill register. Ta skjermbilde av status og eksakt melding i Eiendomsfeed og leverandørinnstillinger (skjul URL med nøkler). Manglende verifisert feed krever en vellykket innhenting, ikke designmalbytte. Hvis innhentingen er ukjent, avstem register før retry.
6. Rollback: stans kjøringer og gjenopprett de tre PHP-programfilene sammen med tilhørende tidligere WSET-program, ikke eldre leverandørdata over serverregisteret. Gjennomfør verifisering før cron gjenopptas.

Denne patchen er en testkandidat. Full verifisering mot ekte PHP-/Windows-miljø gjenstår. Ikke installer over produksjonsdata ukritisk.
