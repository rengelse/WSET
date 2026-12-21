# Testresultater v1.0.233

- Målrettet Node-kjøring: 40 bestått, 0 feilet, 0 utelatt (delmengde av regresjonen).
- Utvidet Node-regresjon: 128 tester, 121 bestått, 0 feilet, 7 utelatt. Seks eksterne lisensintegrasjonstester og én MAL-12-integrasjonstest manglet testmiljø. Ikke hele historiske testpakken.
- Reviderte eksisterende tester for de godkjente endringene i URL-identitet og sletting. Nye tester dekker eldre feilklassifisert RedSP, ny adresse med bevart kode og historikk, ugyldig/ikke-sammenhengende feed, krav om ny autentisering ved vertsskifte, arkivering og gjenoppretting, serveroverføring og avvist/stanset sletting.
- Chromium: 2/2 bestått mot faktisk renderer med simulerte IPC-svar, inklusive statuslinje, trepunktsmeny, samme leverandørnavn, avbrutt sletting, sletting av malbasert tilkobling og historikk, samt bredder 1450, 1100 og 800.
- Source inventory og JavaScript-syntakskontroll bestått. Manifestet er byteidentisk med v1.0.231.
- Logger, designreferanse og skjermbilder: qa-logs/v1.0.233/.

Ikke testet: fysisk Windows-installasjon, faktisk webhotell, RedSP-innhenting, live XSD-validering mot eksternt nettverk, faktisk PHP-/cron-kompatibilitet. Server-API-testene benytter simulert API med eksisterende kontrakt. Dette er en verifiserbar kildekodeleveranse, ikke en bekreftelse på produksjonsdrift.
