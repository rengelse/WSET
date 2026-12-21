# WSET v1.0.226 — testresultater

- 49 beståtte Node-tester, 0 feil, 10 utelatt (eksterne malarkiv mangler).
- 32 kombinasjoner av 4 innholdsrettigheter og website.edit; tillatelse og avslag i preview/start, ugyldige typer, manglende/utløpt lisens, PIN-separasjon.
- Manifestimport, bevaring av eksisterende matrise og individuell allow/deny testet i faktiske ULS 1.0.1 og LPM 1.8.1 databasemotorer.
- Chromium: full lisens, begrenset lisens med fire innholdsrettigheter og blandet/oppdatert lisens (to rettigheter, deretter null med website.edit). Alle tre bestått med simulert IPC. Test av rettighetsendring lukker åpen publiseringsdialog og PIN gir ikke ekstra innholdsrettigheter.
- JavaScript syntaks, pakkeinventar og ZIP-integritet kontrollert.
- Ingen fysisk Windows-installasjon eller FTP/SFTP-forbindelse til produksjonsserver testet.
