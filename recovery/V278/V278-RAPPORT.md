# WSET v1.0.278 / MAL-12 v1.0.93 – WP06, delverifisert kandidat

## Kategoriisolasjon (F66)
New og Existing skilles før kildevalg, preflight, transport og køberegning. Backend cacher separat per prosjekt/kategori og versjon, med konfigurasjonsfingeravtrykk. UI forkaster utdaterte svar etter kategoribytte. Manuell modus henter ikke leverandørfeed ved åpning; eksplisitt Oppdater kø bruker kun valgt kategori. Legacy kilder uten entydig kategori inngår ikke i kategorispesifikk kø; ingen automatisk kategorimigrering. Felles kildekonfigurasjon kan fortsatt leses uten leverandørkontakt. Aggregert oversikt kan bruke kompatible kategorisnapshots; ingen ny automatisk kryssinnhenting. Faktisk webhotell/Windows gjenstår.

## WP06
HTTP-filen beholdes som fil til eksisterende DOM-parser og transaksjon. Strømmet sikkerhetsskanning, kontrollsummer, direkte DOM-innlesing, filbasert segmentert commit, privat snapshot og rollback. Identisk tidligere feed kan gjenbruke DOM. Journalformat og godkjenningsregler beholdes. Full XMLReader-basert behandling av enkeltboliger og minnebegrenset registeroppbygging er ikke implementert. Ingen ny permanent backup eller ny UI.

## Evidens
- WSET aktiv Node-pakke med .93: 1394 bestått, 21 feilet, 270 hoppet over, 1685 totalt. Samme 21 feilidentiteter som .277. To flere skip enn .277; ikke tolket som bestått.
- 54 målrettede Node-tester bestått; separat 17 bestått (overlapp, ikke summer). Fire Chromium-tester med simulert IPC bestått. Eldre kategoritest forventet delt kø; korrigert til separat leseoperasjon, uten automatisk innhenting. Eldre køtest manglet mock for eksplisitt innhenting; supplert. Originalene arkivert.
- MAL-12 .93: 263 bestått, 0 feilet, 9 skip, 272 totalt. Fire nye filbaserte tester består, én DOM-paritetstest hoppet. PHP-lint alle fire patchfiler bestått.
- Måling: identisk råtransaksjon uten DOM/katalogbygging, syntetiske 32/64 MiB filer, PHP 8.4.24. Ved 64 MiB/96M: RSS 78,25→14,73 MiB, PHP peak 68,01→6,0 MiB, wall 2,16→2,25 s. Ved 32M feiler .92 i benchmarkets innlesing, .93 fullfører. Testet også rollback på 64 MiB ved 32M. Én måling per scenario, delvis samtidig med regresjon; CPU/tid ikke robust ytelsesestimat. Ikke direkte sammenlignbar med tidligere benchmark som inneholdt katalog-callback. Full CRON ikke målt.
- Miljø: Linux, Node 22.16.0 under oppgitt minimum 22.23.4, PHP uten DOM/XMLReader/cURL. Full HTTP, alle feedformater, PHP 8.5, Astro-bygg, reelt webhotell og Windows/Electron ikke verifisert. Ikke produksjonsgodkjent. 

F66 innført; totalt 66 forbedringspunkter, 67 pipelines, 192 akseptansescenarier, 19 beslutninger. Alle uavklarte porter beholdes. WSET-korreksjonen endrer ikke serverprotokollen og kan brukes med .92; .93 anbefales først på staging. Ingen påstand om full XML-streaming.
