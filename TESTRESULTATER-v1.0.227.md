# WSET v1.0.227 — testresultater

- 74 utvalgte Node-tester: 64 bestått, 0 feilet, 10 utelatt (eksterne malarkiver ikke tilgjengelige).
- 64 kombinasjoner av server.manage, website.edit og de fire manuelle publiseringsrettighetene. Alle ordinære FTP-IPC-handlinger kontrollert med og uten lisens, ingen avhengighet til PIN. Manglende prosjekt, feil lisens og utløpt lisens avvises.
- Manifestimport, bevaring av eksisterende kontotyper/publiseringsrettigheter, tildeling og individuell tilbakekalling testet i faktisk lisensdatabasemotor fra License & Product Manager 1.8.1 og Universal License Server 1.0.1 med midlertidige SQLite-databaser.
- Chromium med simulert IPC: FTP-navigasjon i driftsmodus, faktisk FTP-arbeidsflate med testprofil og simulert tilkobling, tilbakekalling av FTP-tilgang, synlig hengelås, to manuelle publiseringer via lagret profil, PIN-opplåsing gir ikke FTP, full publisering med website.edit uten FTP, ingen backupknapper på publiseringssiden. Bestått uten registrerte JavaScript-feil.
- Regresjonstester dekker eksisterende backup, gjenoppretting, sikker publisering, serverprofil-scope og simulerte FTP/SFTP-transporter.
- JavaScript-syntakskontroll og ZIP-integritet.
- Ingen fysisk Windows-installasjon eller live FTP/SFTP-forbindelse til produksjonsserver testet.

Se qa-logs/v1.0.227-node.txt og qa-logs/v1.0.227-browser.txt.
