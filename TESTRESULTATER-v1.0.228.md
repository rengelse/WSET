# WSET v1.0.228 – testresultater

- 32 utvalgte Node-tester: 32 bestått, 0 feilet, 0 utelatt. Topbar, dialogkoblinger, versjon, sesjonsopprydding, oppdateringsmotor, eksisterende prosjekt-/publiseringsrettigheter og FTP. Inkludert manifestimport og rettighetsregresjon i de eksisterende lisensdatabasemotorene.
- Chromium med simulert Electron IPC: topbar og brukermeny i fem vindusbredder (960, 1040, 1200, 1440 og 1920 px); begrenset lisens, NO/EN/ES språkvalg, flagg, lokal lagring, uendret prosjektnavn, alle seks menyhandlinger, Escape og klikk utenfor, fokusretur, brukerbytte og utlogging fra Publisering. Bestått uten registrerte JavaScript-feil.
- Eksisterende v1.0.227 Chromium-regresjon: FTP-navigasjon, tilbakekalling, manuell og full publisering via administrert profil og PIN-sperre. Bestått med simulert IPC.
- Skjermbildet er fra den faktiske oppdaterte rendereren i Chromium med testdata. Ikon- og flaggfiler er de eksisterende buntede SVG-ressursene.
- Syntakskontroll av endrede JS-filer og ZIP-integritet. Programmanifest identisk med v1.0.227.
- Full Windows-installasjon, oppdatering via GitHub, reell flytting av arbeidsområde og live FTP/produksjonsoverføringer er ikke testet. Kun utvalgte regresjonstester er kjørt, ikke hele historiske testsettet.

Se qa-logs/v1.0.228-node.txt, qa-logs/v1.0.228-browser.txt og qa-logs/v1.0.228-ftp-browser.txt.
