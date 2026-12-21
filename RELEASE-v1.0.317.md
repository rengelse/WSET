# WSET v1.0.317 – Server Diagnostics & Maintenance

Grunnlag: WSET v1.0.316. Property Service v0.4.8, MAL-12 v1.0.96, eksisterende databaseskjema og cron-oppgaver beholdes. Ingen nye npm-avhengigheter eller serverfiler.

## Diagnostikk
- Ny fane Diagnostikk i Server Manager, for prosjektadministrator med aktiv, vertsnøkkelverifisert SFTP/SSH-tilkobling. Benytter den eksisterende forbindelsen, én fast, skrivebeskyttet SSH-kommando, ikke en ekstra agent på serveren.
- Ett øyeblikksbilde ved åpning og ved manuell Oppdater. Load average (1/5/15 min), minne (MemTotal/MemAvailable), disk (df for SSH-hjemmemappen), PHP CLI-versjon og databaseklientens CLI-versjon. Disse tallene beskriver det eksponerte vertsmiljøet/filsystemet, ikke nødvendigvis webhotellkontoens kvote eller PHP-versjonen for HTTP. Manglende data vises som utilgjengelig.
- Prosessoversikt (maks 50, sortert på RSS, synlig for SSH-bruker), PID, prosessnavn, CPU-prosent fra ps, RSS og kjøretid. Ingen kommandolinjer, prosessdrap eller tjenestestans. New/Existing/øvrige Property Service-workere vises som antall observerte prosesser, ikke en garanti for cron-status eller pågående jobb.
- Leser Property Service-versjon fra den eksisterende runtime-filen core.php (ingen hemmelig konfigurasjon eller API-kall). Faktisk MariaDB-serverversjon vises under Databaser og tjenester ved manuell Test forbindelse; gjenbruk av eksisterende read-only SELECT VERSION()-test og sikker databaseprofil. CLI-klientversjon og serverversjon holdes adskilt.
- Logger: eksplisitt lesing av eksisterende loggmapper logs/ og admin/logs/ under kontomappen; mapper kan navigeres, loggfiltyper filtreres, maksimum 200 oppføringer og siste 32 KiB per utdrag. Avviser traversering, symbolske lenker og andre filer. Ingen automatisk logghenting, loggskriving, nedlasting eller permanent innholdslagring. Andre loggplasseringer kan fortsatt inspiseres via Filbehandler/SSH. Logger kan inneholde fortrolig informasjon.

## Ressurslivssyklus
- Ingen diagnostikkpolling. SSH-probe med tidsgrense (10 sekunder) og maks 64 KiB. Ved fanebytte eller utgang av Server Manager avbrytes ventende SSH-probe og den aktive probekanalen lukkes hvis mulig; allerede påbegynte korte SFTP-lesinger kan fullføres, men svar forkastes. Ingen ny måling i skjult visning.
- Eksisterende lokale statusintervall stoppes ved utgang av Server Manager, inkludert når arbeidsflaten skjules/fjernes. Terminalsesjoner og visninger ryddes opp. Planlagte oppgaver leses fortsatt kun ved åpning, manuell oppdatering eller oppgaveendring.
- Automatisk frakobling ved utgang hvis samme SSH/SFTP/FTP-forbindelse er ledig og ingen operasjon er aktiv/venter. En aktiv/ventende operasjon skal ikke avsluttes; forbindelsen kan i slike tilfeller bli stående etter at operasjonen er ferdig, inntil man kobler fra eller bytter prosjekt. Fast SSH-keepalive (15 sek) er fjernet; serverens idle-timeout kan derfor medføre at ny tilkobling er nødvendig. Publisering kan bruke eksisterende tilkoblingsfunksjon. Ingen endring i selve cron-jobbene, feedarbeidere eller nettsiden.
- Diagnostikk er universell for støttede Linux/SSH-miljøer; kommandoer/filsysteminformasjon som ikke er tilgjengelig kan gi tomme felter. Ingen leverandørspesifikk API-nøkkel kreves. Alwaysdata sin kontoavgrensede ressurskvote er ikke implementert i denne fasen. Vedlikehold er avgrenset til lesing, feilsøking og forbindelsesopprydding, ikke automatiske servermutasjoner.

## Validering
- 47 Node-tester bestått, 0 feil, 0 skip i fem målrettede testfiler (åtte nye tester, samt Server Manager, SSH, Scheduled Tasks og Database Manager).
- Faktisk fast Linux-probe kjørt lokalt, inkludert parsing av manglende data. SSH- og SFTP-kontroller med simulerte transportkanaler, databaseversjon med simulert database.
- To Chromium-skript bestått: ny diagnostikk/avslutning (inkludert ingen videre statusforespørsler, avbrytelse og bevaring av aktiv operasjon), eksisterende planlagte oppgaver. Mock Electron IPC; skjermbildet er ikke faktiske CBPM-ressursdata.
- 10 endrede/nye JS/CJS/MJS-filer bestått syntaks; programfilinventar bestått; testinventar 294 Node-filer og 172 nettleserskript. Alle 31 runtime-filer byte-identiske med v1.0.316. Hele regresjonspakken er ikke kjørt.
- Faktisk Windows/Electron, autentisert Alwaysdata og andre webhotell gjenstår å verifisere. SSH-terminal, idle-timeout og publisering etter navigasjon må testes på CBPM. Ingen faktiske serverfiler eller oppgaver er endret.

## Installasjon
1. Lukk WSET og ta backup av programmet. Installer UPDATE over v1.0.316, eller FULL SOURCE i ny mappe. Ingen nye npm-avhengigheter (ved ren lokal installasjon: installer eksisterende avhengigheter som vanlig).
2. Åpne Server Manager, koble til valgt SSH/SFTP-profil, velg Diagnostikk. Kontroller tallene og målingstidspunkt. Trykk Oppdater manuelt. Åpne logger hvis det finnes loggmapper. Test databaseversjon under Databaser og tjenester.
3. Forlat Server Manager. Sjekk at cron-jobbene fortsatt kjører, og at serverforbindelsen ikke opprettholdes av periodisk keepalive. Test pågående filoverføring separat, og kontroller at den fullføres. Gå tilbake til Server Manager og koble til igjen ved behov.
