# WSET v1.0.315 – Integrated SSH Terminal

Grunnlag: WSET v1.0.314. Property Service v0.4.8 og MAL-12 v1.0.96 uendret. Ingen server- eller databaseoppdatering i denne fasen.

## Funksjoner
- Ny fane SSH-terminal i eksisterende Server Manager, synlig for brukere med `server.manage` og `project.admin` (i tillegg til eksisterende prosjekt-/lisensrettigheter).
- Gjenbruker aktiv, vertsnøkkelverifisert SFTP-profil og eksisterende ssh2-forbindelse. Åpner ekte interaktiv SSH-PTY (`xterm-256color`) på serveren. Ingen ny autentiseringsdatabase, passorddialog eller lokal shell-kjøring. Serveren må tilby interaktiv SSH; FTP/FTPS alene støttes ikke.
- Inntil fire uavhengige terminalsesjoner, lokal scrollback, farger, terminaltilpasning og videresending av tastatursekvenser. Serverens shell styrer historikk og autofullføring; Ctrl+C sendes som kontrolltegn. Ctrl+Shift+C kopierer valgt tekst; Ctrl+V eller Ctrl+Shift+V limer inn, med xterm bracketed paste når aktivert på serveren.
- Sesjoner avsluttes når terminalfanen forlates, prosjekt/server byttes, forbindelsen lukkes eller WSET avsluttes. Inaktiv renderer uten polling får 30 sekunders lease-utløp. Terminalhistorikk lagres ikke av WSET; serverens egen shell-historikk kan lagre kommandoer. Manuelle kommandoer kan endre serverfiler og omgår automatisert publiseringsjournal – ikke endre disse filene samtidig med publisering.
- Prosjekt-/forbindelsesbinding og rettighetskontroll på alle terminal-IPC-kall, med periodisk full lisensvalidering. Sikkerhetsisolering, vertsnøkkelverifisering og eksisterende SFTP-auth beholdes. Fjernstyrt OSC 52-utklippstavle og URL-aktivering er slått av. Inndata, buffer og antall sesjoner begrenses; shell opprettes ikke mens en serveroverføring pågår. Terminalens CSS trenger dynamiske style-elementer; CSP tillater inline CSS style-elementer (ikke inline JavaScript eller eval). Ingen CDN, nye serverkomponenter eller betalt tjeneste.

## Installasjon
Lukk WSET. Ta backup av programmappen. Bruk FULL SOURCE i ny mappe eller pakk UPDATE over v1.0.314. Kjør `npm install` fra programmappen for å installere to nye låste npm-avhengigheter: `@xterm/xterm@5.5.0` og `@xterm/addon-fit@0.10.0`. Start som normalt (`npm run designer`), eller bygg Windows-installasjon med eksisterende byggeprosess. Ikke overskriv node_modules med ukjente gamle pakker. Ingen SSH-kommando, serverinstallasjon, endring i cron, database eller publisering av nettsiden nødvendig.

## Verifisering
- 50 målrettede Node-tester: 48 bestått, 0 feil, 2 hoppet over (eksterne License Server/Manager-fixtures mangler). Syv nye terminaltester inngår, med simulert SSH-kanal og faktisk Server Manager/SFTP-transportkode.
- Chromium-integrasjon bestått med lokal kompatibel xterm-bundle fra Playwright og simulert IPC. Tilkobling, terminalåpning, tastatur/kommandoer, Ctrl+C, Tab, innliming, to sesjoner, størrelsesendring, lukking og rettighetsvisning testet. Skjermbildet viser simulert server, ikke live-innlogging.
- Syv endrede/nye JavaScript-filer syntakskontrollert; programfilinventar og testinventar verifisert. 292 registrerte Node-testfiler; hele regresjonspakken er ikke kjørt.
- Begrensninger: npm-registeret er utilgjengelig i testmiljøet. Eksakte nye npm-pakker, faktisk Electron/Windows-pakking, ekte SSH-auth, Alwaysdata og serverens nano/MariaDB-programmer er derfor ikke live-testet. Lokalt Node v22.16.0 er under prosjektets deklarerte minimum (se package.json). Ingen bygget eller signert Windows-installasjon leveres. Kontroller installasjon og akseptanse i Windows før videreutvikling.

## Akseptanse hos bruker
1. Åpne Server Manager, koble til CBPM med eksisterende SFTP-profil, åpne SSH-terminal, klikk Ny terminal.
2. Kjør `pwd`, `php -v`, `whoami`. Kontroller at resultatene kommer fra serveren.
3. Test piltast opp, Tab, Ctrl+C, innliming/kopiering og en andre terminal. Endre vindusstørrelsen.
4. Koble fra og bekreft at begge terminalsesjoner avsluttes; koble til på nytt.
5. Bekreft at eksisterende filbehandler, databasefanen og publiserte eiendommer fungerer som før.

Neste fase v1.0.316 – Scheduled Task Management. Ikke implementert her.
