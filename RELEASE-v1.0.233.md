# WSET v1.0.233 – Property Feed Identity & Connection UI Refinement

## Bruk
- Innstillinger → XML & eiendomsfeeder: statuslinje med servermål, siste verifisering og boligantall. Tre like brede knapper som i godkjent illustrasjon.
- Velg eksisterende kilde, skriv ny HTTPS-adresse og klikk Lagre kilde. Den opprinnelige kildekoden beholdes. Tilkoblingen valideres før lagring; i produksjon benyttes også eksisterende Kyero XSD-kontroll. Ved endring av vertsnavn med autentisering må passord/nøkkel oppgis på nytt, for å unngå overføring av lagret hemmelighet til en annen server.
- Serverstyrt kilde: eksisterende autentiserte XML-servertilkobling og støtte for direkte innstillingsoverføring kreves (MAL-12 v1.0.72-kompatibel). Lagre kilde overfører den validerte konfigurasjonen; lokal konfigurasjon lagres etter at serverstatus er bekreftet. Serverstatus avslører ikke URL/passord; faktisk cron-kjøring må kontrolleres på webhotellet. Ved nettverksfeil etter serverens lagring kan serveren være endret selv om klienten ikke har fått bekreftelse. Kontroller serverstatus og prøv på nytt.
- Velg trepunktsmenyen på den konkrete leverandørtilkoblingen → Slett tilkobling. Bekreft. For serverstyrt eller tidligere distribuert kilde kreves verifisert serverstans før lokal sletting. Ved feil beholdes lokal tilkobling. Forhåndsdefinerte leverandørmaler forsvinner ikke.

## Identitet og sikkerhet
- Tilkoblingens navn avgjør ikke om den kan slettes. Valg av mal registreres eksplisitt for nye tilkoblinger. Eldre tilkoblinger har ikke pålitelig informasjon om hvordan de ble opprettet; de behandles som eksisterende, redigerbare og slettbare tilkoblinger. Standardmalen kan vises separat selv om navnet er likt.
- Eksisterende kildekoder, godkjente XML-filer, bilder, referanser, merking, private snapshots og importbeslutninger beholdes. Historikk for slettede kilder arkiveres lokalt uten URL eller passord, og vises under Historikk. Ny tilkobling med samme sist registrerte URL kan gjenbruke den arkiverte identiteten. Første kildekode følger tidligere konvensjon for kompatibilitet, men endres ikke når URL-en endres.
- Hvis det finnes tidligere snapshot, må en endret forbindelse fortsatt passere eksisterende kontinuitetskontroll og ha minst én gjenkjennelig ID/referanse. Dette er et sikkerhetsvalg for å unngå at et helt annet register tolkes som samme kilde. En helt ny portefølje uten overlapp må opprettes separat.
- Eksisterende server-API støtter stans, ikke permanent sletting av serverkonfigurasjon. Serverens stansede oppføring og eventuell kryptert serverkonfigurasjon beholdes. Det er ikke innført ny PHP-kode eller overskriving av publiserte serverfiler.
- Ingen endring i lisensrettigheter, programmanifest, publiseringseierskap eller serverprofil. Ingen automatisk synkronisering av feedkonfigurasjon mellom PC-er er innført.

## Bygg
Bruk eksisterende WSET-byggeprosedyre og samme produksjonskonfigurasjon som før. Se README.md. Ingen endring i License & Product Manager eller Universal License Server.
