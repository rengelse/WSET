# WSET v1.0.227 – Independent FTP Access Control

Bygger på komplett v1.0.226. Server / FTP er nå en selvstendig, konfigurerbar lisensfunksjon `server.manage` (i tillegg til `project.manage`). Det er ingen kobling til `website.edit` eller prosjektets PIN. Manglende FTP-rettighet gir synlig hengelås i navigasjonen og sperrer de ordinære FTP-operasjonene i Electron main. Rettighetsoppdatering stenger FTP-arbeidsflaten når rettigheten fjernes. Pågående jobber avbrytes ikke automatisk; nye handlinger kontrolleres mot gjeldende verifiserte lisens, med eksisterende offline-policy.

Publiseringssiden bruker FTP-snarveien for brukere med FTP-rettighet, ellers den eksisterende begrensede tilkoblingen til lagret prosjektserverprofil. Rettigheter for manuell innholdspublisering og full nettstedspublisering er uendret. Publisering uten generell FTP-tilgang benytter de konfigurerte publiseringsmappene. Nettstedsrelaterte moduler og SMTP kan fortsatt lese begrenset status for den aktive serverprofilen når nettstedsrettigheten er tildelt. Dette gir ikke tilgang til FTP-filbehandleren.

Seksjonen «Sikkerhetskopier og eksportfiler» er fjernet fra publiseringssiden (Åpne Publish, Vis separate ZIP-filer, Åpne Backup, Gjenopprett Publish). Underliggende backup, ZIP-generering, gjenopprettingsmotor og eksisterende filer er uendret. Øvrige eksisterende funksjoner i den separate genereringsdialogen er beholdt.

## Oppgradering

1. Importer `WSET-Program-Manifest.json` i License & Product Manager v1.8.1 under Produkter → Importer manifest. Samme produkt-ID `wset`. Eksisterende kontotyper og funksjonstildelinger beholdes. Universal License Server v1.0.1 beholdes.
2. Velg WSET → Kontotyper. Tildel **Server / FTP** til ønskede kontotyper og lagre. Ingen automatisk tildeling, heller ikke Enterprise. Uten eksplisitt tildeling er FTP låst. Eksisterende publiseringsrettigheter beholdes.
3. Oppdater WSET til v1.0.227 og synkroniser lisensen med serveren. Behold eksisterende arbeidsområde og serverprofiler.

## Avgrensning

`server.manage` gir generell manuell filbehandling mot serveren, begrenset av serverkontoens faktiske FTP/SFTP-rettigheter. Dette er ikke et serverfilsystem-ACL per katalog; en bruker med rå FTP-skrivetilgang kan i prinsippet endre nettsidefiler direkte. For brukere som bare skal publisere innhold, tildel de respektive `publish.*`-rettighetene og benytt forhåndskonfigurert serverprofil i stedet. Full, administrert nettstedspublisering gjennom WSET krever fortsatt `website.edit` og PIN. Ingen endringer i nettstedets maler, automatisk XML-synkronisering eller eksisterende prosjektdata.

## Tester

74 utvalgte Node-tester: 64 bestått, 0 feilet, 10 utelatt (eksterne malarkiver mangler). Chromium med simulert IPC: FTP uten nettstedstilgang, tilbaketrekking, hengelås, manuell publisering uten FTP, full publisering med PIN uten FTP og fjernet panel bestått. Se TESTRESULTATER-v1.0.227.md. Windows-installasjon og faktisk produksjonsserver er ikke testet.
