# WSET v1.0.256 – Global Performance & Operation Engine Optimization

Basert på v1.0.255. Ingen endringer i MAL-12 v1.0.84, PHP-gateway, cron, programmanifest eller lisensserver.

## Endringer
- Automatisk prisoppdatering via WSET samler opptil 50 kvalifiserte endringer per atomisk transaksjon. Én innledende registerlesing og én verifisering per gruppe, med kontroll av hver pris. Beskyttelse av manuelle priser, retry og sikkerhet ved usikkert transaksjonsresultat beholdes. Ved tidligere feil reduseres gruppestørrelsen ved nytt forsøk. Ingen avhengighet av manuell importkø.
- Felles publisering bruker serverberegnet SHA-256 når eksisterende autentisert transport støtter det. På SFTP-only-servere brukes sikker lokal kontroll av fjernfilens innhold; eksisterende filer må da fortsatt leses over nettverket. Uendrede filer lastes ikke opp; ingen ren størrelses- eller tidsstempelbasert integritetskontroll. XML-eierskapskontroll, backup, rollback og sluttverifisering beholdes.
- Metadataoperasjoner i felles publisering behandles med begrenset samtidighet (4). Direkte avgrenset lesing i stedet for unødvendige lokale mellomfiler der transporten støtter dette.
- Kortvarig cache (15 sekunder) for egnet, skrivebeskyttet eiendomsforhåndsvisning, bundet til prosjekt og servertilkobling. Aldri som grunnlag for skriving. Eksisterende tilkoblingsgjenbruk og overføringsarbeidere beholdes.
- Lokal klargjøring av publiseringsfiler med begrenset samtidighet (4), og færre repeterte oppslag og mediereferanser. Full nettsidegenerering beholdes; inkrementell komponentgenerering er ikke innført.
- Felles operasjonskø gir opp etter 180 sekunders venting på ressurs, uten å frigjøre en annen aktiv skriving. Registerlesing får 120 sekunders samarbeidsbasert budsjett; forberedelse til registertransaksjon og automatisk prisbehandling får 180 sekunders budsjett ved sikre avbruddspunkter. Ikke en hard maksimal kjøretid for aktive servertransaksjoner, pågående I/O eller rollback. Ingen ny skrivetransaksjon startes etter budsjettets utløp i den aktuelle behandlingen.
- Operasjonsstatus viser rapportert fremdrift når målbart, og varsler etter 60 sekunder uten ny fremdriftsrapport. Dette er ikke bevis for at en jobb har låst seg. Bakgrunnsfeil logges. Ingen rutinemessig ekstra brukerbekreftelse.

## Målinger og tester
- Nye målrettede tester: 12 av 12 bestått. Med simulert transportforsinkelse: 20 prisendringer, 20 → 1 skrivetransaksjoner og 21 → 2 registerlesinger; 120 prisendringer, 3 skrivetransaksjoner og 4 registerlesinger. Dette er ikke målt produksjonstid.
- Utvidet regresjon: 147 tester, 130 bestått, 5 feilet og 12 hoppet over. Samtlige fem feil ble også reprodusert i uendret v1.0.255: tre eldre test-fixtures med feil arkivtype/template-format og to Analytics VM-tester med manglende `moduleProgress`. Ikke en feilfri samlet regresjon. Logger følger kildepakken.
- 293 godkjente programfiler; kildeinventar og Electron Builder-konfigurasjon kontrollert. Node 22.16.0 i testmiljøet, under deklarert minimum. Full Windows/Electron-kompilering, faktisk SFTP/SSH på webhotellet, PHP-transaksjon og cron i produksjon er ikke testet. Ingen produksjonsendringer utført.

## Installasjon og produksjonstest
Bygg med `npm run dist` i det ordinære Windows-byggemiljøet. Ved allerede installert MAL-12 v1.0.84 er ingen ny malpublisering eller PHP-patch nødvendig. Cron-jobben beholdes. Hvis v1.0.84 ikke er installert, følg v1.0.255-dokumentasjonen for tidligere oppgradering.

Test én XML-oppdatering, ordinær lokal lagring, bildefiler og en ordinær publisering. Kontroller faktisk serverpris, historikk og operasjonsstatus. Test serverbasert automatikk separat med WSET avsluttet. Ikke start ny synkronisering mens en gammel skrivetransaksjon fortsatt kjører. Kontroller eventuell recovery-status før ny skriving.

Kjør de nye testene med `npm run test:global-performance`.
