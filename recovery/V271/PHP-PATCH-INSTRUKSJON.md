# MAL-12 v1.0.91 – WP04 PHP-patch

For en verifisert installasjon med MAL-12/PHP v1.0.90. Kun PHP-programkode, ikke design eller data. Hvis installasjonen kjører en eldre eller ukjent motor, verifiser først at v1.0.90-patchen er installert; ikke bland inkompatible komponenter.

1. Bruk isolert testprosjekt/servermål. Pause automatikk og cron, og kontroller at ingen publisering eller registerreparasjon pågår. Ved uavklart transaksjonsjournal: avklar den med eksisterende motor før oppgradering. Ikke slett låser, journaler eller registerfiler manuelt.
2. Ta kopi av **programfilen** `app/properties/cbpm-repository.php` under kontoroten. Erstatt bare denne med filen fra ZIP-pakken. Ingen leverandør-XML, statusfiler, egne annonser, medier eller konfigurasjon overskrives.
3. Kjør `php -l app/properties/cbpm-repository.php` på webhotellet om SSH er tilgjengelig. Kontroller status/tilkobling i WSET v1.0.271. Test en ordinær godkjenning/publisering i isolert testmål; kontroller faktisk register og nettside. Bekreft at ny oppdatering av køen ikke viser allerede publisert bolig som ny.
4. Test feil- og avbruddshåndtering kun i testmiljø; aldri fremprovoser prosessdrap på produksjonswebhotellet. Ved ukjent publiseringsutfall: kontroller serverregisteret før nytt forsøk. Ikke kjør gjentatte publiseringsforsøk i blinde.
5. Ved behov for programrollback: pause kjøringer, avklar eventuell aktiv journal, og gjenopprett bare forrige programfil. Ikke tilbakefør gamle boligdata over registeret. Kontroller status før automatikk gjenopptas.

PHP DOM, XMLReader og cURL er ikke tilgjengelige i byggemiljøet. Full HTTP/XML, Windows/Electron og faktisk webhotell er ikke verifisert. Testkandidat, ikke produksjonsgodkjent.
