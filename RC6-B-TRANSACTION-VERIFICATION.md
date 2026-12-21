# WSET v1.0.240 – STEP5 RC6-B – Unified Transaction Engine

Status: **verifikasjonskandidat i samme RC6-B, ikke endelig godkjent.** Grunnlag: RC6-B UPDATED og MAL-12 v1.0.74 STEP5 RC4 UPDATED. Ingen endring av mal-ID, produktomfang, design, lisensiering eller infrastruktur.

## Endringer
- Normal WSET-publisering av leverandørboliger, egne boliger, priser, felt, status, arkivering og prosjektmetadata bruker nå `commitPreparedPropertyRows`. SFTP klargjør private filer under `storage/property/staging/wset-<id>`; aktiv registerendring utføres av den eksisterende PHP-journalen gjennom `cbpmRepoPreparedCommit`. PHP-API og cron beholder den samme `cbpmRepoWriteTransaction`-mekanismen. SFTP brukes fremdeles til transport, installasjon, konfigurasjon og reparasjon, ikke normal direkte aktivering av boligfiler.
- Serveren kontrollerer målmapper, inventar, innholdshash, identiteter, avkorting, filstier og eksisterende bilder. Stale plans avvises; journalen håndterer rollback. Ukjent svar bevarer staging og skal ikke automatisk gjentas. Ordinær FTP-nettleser blokkerer direkte endringer i beskyttede boligområder. Eksterne FTP-klienter er utenfor WSETs kontroll.
- PHP kalles gjennom allerede autentisert SSH (PHP CLI), eller allerede autentisert HTTPS XML-admin. Ingen nytt token eller passordoppsett. Forutsetter at testserveren har ny MAL-12-runtime, privat katalogtilgang og én fungerende PHP-aktiveringskanal. Ren SFTP uten PHP-kommando eller eksisterende HTTPS-admin er ikke tilstrekkelig. Standalone/egne boliger krever verifisert registermål også ved publisering; faktisk standalone Electron-flyt må testes.
- PHP-katalogen kan lese stabilt live-register under PHP-klargjøring ved kontroll av fase-token før/etter lesing. Fase-token ligger i den eksisterende account mutex, ikke en ny lås. Under aktivering leses komplett gammel/ny projeksjon fra eksisterende journal. Ukjent SFTP-lås eller skadet metadata avvises. Full website/FTP-installasjon kan fortsatt medføre kort venting/503. Full WSET-lesesnapshot-isolasjon over en hel svært kort transaksjon er ikke dokumentert; før/etter-låsekontroll er fortsatt begrenset. Crash-/strømbruddstest gjenstår.

## Resultater
- WSET målrettet: 100/100 bestått. WSET full Node: 1035 bestått, 92 feilet, 260 hoppet over, 1387 totalt. Identisk sett feilede testnavn som RC6-B UPDATED.
- MAL-12 full Node: 215 bestått, 0 feil, 2 hoppet over. PHP syntaks: 27/27 serverfiler. PHP: 86 beståtte kontrollpunkter i fem fullførte skript, derav 17 nye for staged commit/lesefase. Fire tidligere ekte XML-skript og ett nytt ekte XML/CLI-skript returnerer 77 (miljøbegrensning); enkelte skript har delvis gjennomførte kontrollpunkter før skip.
- WSET testtransport simulerer PHP-grensen; PHP-journaltester kjører faktisk PHP-kode, men simulerer XML-parsergrensen i de nye katalogtestene. Dette er ikke en ende-til-ende-test på webhotellet.
- Fem eldre publiseringstester er omskrevet til gjeldende låste kontrakt (ikke erstatt leverandørfil, ikke slett hele egenboligfilen, verifisert servermål, private stagingfiler, rollback og eksplisitt arkivering). Fem eksisterende registertestfiler har fått simulert PHP-transport; forretningsassertions beholdt. Opprinnelig før-/etter-testlogg følger dokumentasjonen. Ingen av de 92 tidligere feilede testene er fjernet eller reparert i RC6-B.

## Godkjenningsport: ekte PHP/XML og webhotell
Node v22.16.0 er lavere enn deklarert minimum 22.23.4. PHP 8.4 CLI mangler DOM, XMLReader og curl. Forsøk på å hente systempakker ble blokkert av DNS. Ingen tilgang til brukerens testwebhotell eller Windows-installasjon her.

I utpakket MAL-12 FULL SOURCE på testmiljø med PHP 8.3+ og nødvendige utvidelser, kjør:

```sh
php -v
php -m
php scripts/test-rc6b-real-prepared-commit.php
php scripts/test-rc6b-real-xml-batch.php
php scripts/test-bulk-approval-step2-v74.php
php scripts/test-universal-property-feed-v72.php
php scripts/test-xml-step1-v74.php
```

Det nye scriptet bruker isolert midlertidig kontomappe, faktiske XML-filer og ekte lokal PHP CLI-prosess. Det skal ikke skrive til nettstedets eksisterende register. Verifiser deretter på testwebhotellet med oppdatert MAL-12 og WSET: godkjenn seks nye boliger uten å miste de gamle, oppdater felt/pris/status, arkiver én, publiser egne boliger, endre prosjekt, simuler avbrutt tilkobling og samtidige endringer. Sjekk at nettsiden fortsetter å vise en komplett katalog og at kun den valgte eiendommen endres. Sjekk også manuell FTP-vern og ordinære andre FTP-overføringer. Test det samme med faktisk Windows/Electron. Bruk ikke produksjon.

**Ikke gå videre til RC6-C eller FINAL før denne godkjenningsporten er oppfylt.** De 92 historiske regresjonsfeilene og øvrige hoppede tester behandles i den låste planen. Ingen ytterligere utviklingstrinn er opprettet.
