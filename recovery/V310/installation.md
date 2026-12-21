# WSET v1.0.310 – Centralized Configuration & Installation Refinement

Utgangspunkt: v1.0.309 FULL SOURCE (kontrollert byte for byte mot opplastet arkiv). Avgrenset WSET-endring. SSH-terminal, nye tjenester, migrasjonsmotor, SQL-editor og CB1-produksjonstilpasning er ikke inkludert.

## Bruk
1. Lukk WSET, ta backup, oppdater fra v1.0.309 eller bruk FULL SOURCE i ny programmappe.
2. Åpne Server Manager → Databaser og tjenester. Koble til riktig verifisert SFTP-profil. Profilnavnet er ikke serveridentiteten.
3. Velg Eiendommer → Konfigurer. Registrer MariaDB-vert, port, databasenavn, bruker og passord. Registrer API-adressen dersom den ikke allerede er lagret. Eksisterende API-forbindelse/token hentes fra samme krypterte prosjektlager som tidligere; token må ikke registreres på nytt ved uendret URL. Ny token genereres ved tomt felt og ingen lagret forbindelse. Ved eksisterende verifisert forbindelse må endret token eller endret adresse verifiseres. En ny, ubekreftet forbindelse kan lagres før installasjon.
4. Lagre. Dette endrer ikke serverfiler eller database. Test forbindelse. Installer blir tilgjengelig for den godkjente utviklingspakken etter bestått databasetest og lagret API-konfigurasjon.
5. Klikk Installer. Ved manglende privat config.json åpnes en separat installasjonsdialog. For eksisterende database skal valget om initialisering stå AV. Opprettelse av tabeller krever uttrykkelig valg og en helt tom database. Databasen og databasebrukeren må allerede eksistere. Backend kontrollerer også DB-tilgang før installasjon. Installasjonen verifiserer API med token før transaksjonen godkjennes; først etter fullført transaksjon lagres bekreftet prosjektbinding lokalt.
6. Kontroller installasjon, deretter åpne Eiendommer eller Eiendomsfeed New/Used. Statuspanelet er skrivebeskyttet og bruker samme krypterte prosjektbinding. Ingen separat API-konfigurasjon i fagmodulen.

CBPM-utvikling: mysql-cbpms.alwaysdata.net, port 3306, cbpms_properties_dev, https://cbpms.alwaysdata.net/api/property-v2/index.php. Bruk ditt eksisterende databasebrukernavn og passord. Disse er ikke forhåndsutfylt i nye databaseprofiler. Eksisterende lagrede databaseprofiler beholdes. Det er fortsatt én aktiv Property Service-API-binding per WSET-prosjekt og bruker; databaseprofiler er isolert per SFTP-profil. Bytte av et allerede bundet register krever eksplisitt bekreftelse og vellykket autentisert verifikasjon.

## Endringer
- Sentral redigering av database og aktivt Property Service-API i Server Manager; gamle connect/disconnect-handler og gamle redigerbare felt i Eiendomsfeed fjernet.
- Kompakt todelt dialog i WSET-stil, maskerte hemmeligheter, egen installasjonsdialog. Hovedoversikt beholdt, detaljpanelet har tre kolonner. Uutfylte nye DB-profiler har ingen hardkodede host/navn; port 3306 er standard.
- Tjenesteinstallasjon gjøres separat; ordinær nettsidepublisering kontrollerer nødvendig tjeneste uten å aktivere det gamle konfigurasjonsløpet. Manuell filoverføring er fortsatt kun filoverføring.
- MariaDB-skjema, original Property Service PHP-runtime, MAL-12 og møbler/utleie uendret. Sikkerhetsbegrensningen i v0.4.5-installasjonsadapteren til CBPM beholdes med vilje. Ikke produksjonsklar for CB1.
- Lagret databasepassord og API-token lagres kryptert lokalt. Endring av lokal databaseprofil endrer ikke allerede installert serverkonfigurasjon. Ingen automatisk passordrotasjon, serveroppgradering eller migrering.

## Verifikasjon
115/115 målrettede Node-tester, ingen feil eller skip, med faktisk MAL-12 v1.0.96 og Property Service v0.4.5 runtime. Tre Chromium-testskript bestått: Server Manager, Eiendomsfeed/eiendomsregister, kompakt konfigurasjons-/installasjonsdialog. IPC/preload og nettverk er simulert i nettlesertestene; dialogens CSP ble fjernet bare i testharness for å laste faktiske lokale HTML/CSS/JS-ressurser i det begrensede Chromium-miljøet. PHP bootstrap-test verifisert med ekte runtime, uten DB. Testinventar og endret JavaScript-syntaks kontrollert. Full WSET-regresjon er ikke kjørt på nytt. Node v22.16.0 er lavere enn deklarert minimum. Windows/Electron, live SFTP, live MariaDB og Alwaysdata er ikke verifisert. Dette er en testkandidat.
