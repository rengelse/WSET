# MAL-12 v1.0.89 – WP02 PHP-patch

KUN for eksisterende MAL-12 v1.0.88, testserver først. To PHP-kildefiler, ingen lagrede XML-, register- eller prosjektdata. Ikke last opp ZIP som nettsted.

1. Stans planlagt cron og WSET-automatikk midlertidig. Kontroller at ingen innhenting/overføring pågår. Ta kopi av **de to PHP-programfilene**, ikke leverandørdata.
2. Finn faktisk kontorot og webrot i Server / FTP. Pakk ut oppdateringsfilene. Erstatt `app/properties/cbpm-repository.php` under kontorot, deretter `api/property/cbpm-admin.php` under faktisk webrot. `WEBROOT` i ZIP er plassholder, ikke et mappenavn som skal opprettes.
3. Verifiser syntaks med `php -l` på begge filer, autentisert `url-feed-status` skal returnere `feedTransferLease: 1`, `acquisitionModes: 1`, øvrige eksisterende kapabiliteter og PHP-krav bestått. Bekreft registeret med vanlig WSET-tilkobling.
4. Kjør Synkroniser nå i isolert testprosjekt for alle tre metoder; test deretter pause og cron. Gjenoppta kun planlagt automatikk når riktig metode og status er kontrollert.
5. Ved rollback: stans kjøringer, gjenopprett kun de to PHP-programfilene fra kopi og bruk tilsvarende tidligere WSET-kode. Ikke gjenopprett gamle leverandørdata over serverens register. Hvis publiseringens utfall er ukjent, avstem registeret før ny kjøring.

MAL-template FULL er for ny/testet program-/malmappe. Ikke importer som overskriving av et eksisterende nettsted eller prosjekt. PHP-patchen er den minimale serverendringen. Ingen ny registrering av kilder nødvendig. Ikke endre URL, passord, kilde-ID eller cron-plan som del av installasjonen. Eksisterende daglig intervall beholdes. 

F09 er delverifisert: lease per kilde ved klientoverføring, timeout 30 minutter; eksplisitt abort rydder tokenbundet staging. Cron-forsøk har unik ID og 15 minutters sperre, eldre forsøk kan ikke committe etter at kilde/sesjon har endret seg. Full fysisk samtidighets- og commit/recovery-test gjenstår (WP04). Eldre PHP v88 kan fremdeles brukes til WP01-lesing, men har ikke disse beskyttelsene; deploy v89 for WP02. Ingen serverdatamigrering.
