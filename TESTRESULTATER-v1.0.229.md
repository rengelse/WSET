# WSET v1.0.229 – testresultater

- 46 utvalgte Node-tester: 42 bestått, 0 feilet, 4 utelatt (eksterne lisensprogrammers testmiljø ikke satt opp for disse testene). Nye tester av lokal oppstartskonfigurasjon med simulert Electron-app, Windows-login-argument, OS-avvisning, eksternt deaktivert oppstart, skjul/gjenåpning, manglende tray, eksplisitt avslutning med lagre/avbryt, konto- og IPC-integrasjon. Også eksisterende FTP, publisering, topbar, oppdatering og pakkeintegritet.
- To Chromium-tester av faktisk renderer med simulert IPC: brukerkontomodal ved 1040×660, 1440×900 og 1920×1080 uten rullefelt, ingen gjentatt rolle eller utløpsdato, simulert lisensfornyelse, passord- og PIN-dialoger, alle tre brytere, språk NO/EN/ES, eksisterende brukermeny, brukerbytte og utlogging. Begge bestått. Skjermbilder bruker syntetiske testdata.
- Syntakskontroll av endrede JS/CJS, kildeinventar og ZIP-integritet. Programmanifest uendret.
- Ikke testet: fysisk Windows-installasjon, Win32 Tray og oppstartsregistrering ved omstart, faktisk Windows-avslutning, suspend/resume, signert Windows-oppdatering og live FTP. Systemstatusfeltet er ikke Chromium; testene av dette er enhets-/integrasjonstester med stubbede Electron-grensesnitt. Oppdateringsmotor er fortsatt deaktivert i eksisterende kildekode. Full historisk testsuite ikke kjørt.

Manuell Windows-akseptanse: installer og start WSET; sjekk Oppstartsapper og programinnstillinger. Lukk med X, gjenåpne fra ikonet og fra snarveien (én prosessinstans). Test Avslutt WSET med ulagrede endringer, både avbryt og lagre. Start Windows på nytt med oppstart aktivert; kontroller at ikonet kommer frem uten synlig hovedvindu og at ordinær autentisering fortsatt kreves dersom økten ikke kan gjenopptas. Slå av oppstart og kontroller etter neste omstart. Kontroller også Windows-avslutning og eventuell oppdatering.

Logger: qa-logs/v1.0.229-node.txt, qa-logs/v1.0.229-browser.txt, qa-logs/v1.0.229-topbar-browser.txt.
