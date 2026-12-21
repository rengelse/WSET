# WSET v1.0.316 – Scheduled Task Management

Grunnlag: v1.0.315. Property Service v0.4.8, MAL-12 v1.0.96 og alle medfølgende serverruntime-filer beholdes. Ingen nye npm-avhengigheter.

## Funksjoner
- Ny fane **Planlagte oppgaver** i eksisterende Server Manager, med felles oppgavemodell og adapterregister. Alwaysdata er første implementerte adapter. Andre webhotell har fortsatt SSH/SFTP, men ingen automatisk oppgaveadministrasjon før en egnet adapter er implementert. Ingen fallback til `crontab -e`.
- Administrerer de faktiske oppgavene på Alwaysdata-kontoen via HTTPS `https://api.alwaysdata.com/v1/job/` (GET, POST, PATCH, DELETE), med `alwaysdata-synchronous: yes` og kontobundet Basic-autentisering. SSH-brukere hentes fra `/v1/ssh/`. Ingen antatte bruker-ID-er. Dokumentasjon: https://api.alwaysdata.com/v1/job/doc/ og https://help.alwaysdata.com/en/docs/development/api/usage/.
- Oversikt over kommando, merknad, SSH-bruker, tidsplan og aktiv/deaktivert. Opprett/rediger kommandooppgaver, pause/aktiver og slett. Andre eksisterende oppgavetyper kan vises, pauses/aktiveres og slettes, men ikke redigeres i denne versjonen. Intervall, daglig klokkeslett (serverens tid) og femfelts numerisk cron-uttrykk. Serveren validerer endelig tidsplan. Arbeidsmappe, e-post og miljøvariabler på eksisterende oppgaver beholdes ved PATCH; ikke egne redigeringsfelt i denne fasen.
- Valgfrie Property Service-maler for New/Existing, basert på valgt kontonavn og SSH-bruker; hvert minutt, deaktivert som standard. Ingen automatisk opprettelse, endring, sletting eller aktivering ved innlogging/oppgradering. Identiske kommandoer av samme oppgavetype blokkeres ved nyopprettelse/redigering for å unngå doble jobber; eksisterende duplikater blir ikke slettet. Pausing stopper ikke nødvendigvis en allerede kjørende jobb. Ingen umiddelbar kjøring eller loggvisning i denne fasen.
- Krever `server.manage` og `project.admin`, aktiv vertsnøkkelverifisert SFTP-profil og bekreftet `/home/<konto>`; oppgaver gjelder hele webhotellkontoen, ikke bare én nettside. Kontoen og SSH-brukeren kontrolleres mot profilen og API-listen. Lokal nøkkel lagres med OS-kryptering per bruker, prosjekt og serverprofil (inkl. vertsidentitet), ikke i prosjektarkivet. Ingen nøkkel returneres fra lagringen til renderer; innskrivingsfeltet fjernes etter bruk. Ingen redirect, vilkårlig API-URL eller rå API-feilmelding. Nøkkelen opprettes av administrator hos Alwaysdata med nødvendige rettigheter til jobber og lesetilgang til SSH-brukere.
- Native bekreftelse før alle servermutasjoner; ny kontroll av prosjekt/tilkobling og aktuell oppgave før endring, gjenlesing etter endring. Ved usikker respons må listen oppdateres før nytt forsøk. Ingen automatisk retry av mutasjoner. API-listen oppdateres ved åpning og på forespørsel, ikke ved kontinuerlig polling. Ingen transaksjon på tvers av Alwaysdata-kontrollpanel og WSET; samtidige eksterne endringer mellom kontroll og PATCH kan ikke utelukkes.

## Installasjon
Lukk WSET, ta backup av programmappen. Installer UPDATE over v1.0.315, eller FULL SOURCE i ny mappe. Ingen nye avhengigheter; dersom du allerede kjører v1.0.315, kreves normalt ikke ny npm install. Ingen serveroppgradering, databaseendring eller ny publisering. Behold cron-jobbene som de er.

1. Koble til eksisterende CBPM-profil i Server Manager.
2. Åpne Planlagte oppgaver → Konfigurer; velg Alwaysdata, konto `cbpms`, API-nøkkel fra Alwaysdata-profilen. Nøkkelen er ikke SSH-passordet eller Property Service-tokenet.
3. Kontroller at eksisterende New/Existing-jobber vises med riktige kommandoer, SSH-bruker og intervall. Ikke opprett på nytt hvis de finnes.
4. Test først lesing. Opprett deretter om ønskelig en ufarlig midlertidig oppgave deaktivert, kontroller at den vises i kontrollpanelet, rediger og slett den. Test pause/aktivering bare på en oppgave du kan trygt endre.

## Verifisering og begrensninger
- 39 målrettede Node-tester bestått, 0 feil, 0 hoppet over (9 nye tester for adapter, validering, konto/vertsbinding, kryptert lagring, CRUD, duplikatkontroll, avbrutt godkjenning, endret kontekst/revisjon, API-feil og paginering; eksisterende SSH-, server- og databasetester).
- Chromium-test av faktisk Server Manager-renderer med simulert IPC: tilkobling, konfigurasjon, liste, pause/aktivering, oppgavemal, opprettelse, redigering, sletting, frakobling og rettigheter. Skjermbildet viser simulerte oppgaver.
- Sju endrede JS-filer syntakskontrollert, kildeinventar og testinventar bestått. 293 registrerte Node-testfiler; hele regresjonspakken er ikke kjørt. Lokal Node v22.16.0 under deklarert minimum; ingen Windows/Electron-pakking eller live Alwaysdata-API-kall med autentisering. REST-adapteren følger offentlig dokumenterte felt og metoder, men faktiske svarformater, enumverdier, rettigheter og skrivemutasjoner må akseptansetestes hos bruker. Kun kildepakker leveres, ikke signert Windows-installasjon.
- Ingen faktiske serveroppgaver er endret under utvikling.

Neste fase: v1.0.317 – Server Diagnostics & Maintenance. Automatisk cron-opprettelse under full installasjon er ikke innført i v1.0.316.
