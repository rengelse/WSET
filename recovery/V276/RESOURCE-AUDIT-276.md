# WP06 – Resource Optimization & Resilience: baseline v276

Basis: WSET 1.0.275 og uendret MAL-12/PHP 1.0.91. Handover 14.12.2026; D19. Ingen optimalisering implementert i v276.

## Bekreftet kildekartlegging
- R01/R08: cbpm-sync-lib.php:351–370 samler HTTP-respons i $body og kaller curl_close. Størrelsesgrense og sikkerhetsvalidering skal beholdes. PHP 8.5-advarsel observert i hostinglogg, ikke lokalt reprodusert.
- R02–R04: cbpm-sync-lib.php:444–451 bygger komplett DOM; cbpm-repository.php:537–550 samler kvalifiserte objekter; 708–731 leser og parser ny/tidligere feed. Minnebidrag ikke isolert i dette miljøet.
- R05/R06: cbpm-repository.php:345–373 bygger registre og katalogrevisjoner før/under/etter aktivering. Katalogoppbygging i benchmark er syntetisk callback, ikke faktisk registerprofilering.
- R07: identiske filskrivinger unngås allerede i transaksjonsfunksjonen. Metadataendring utløser fortsatt katalogarbeid; ikke anta at identisk feed alltid kan hoppes over.
- R09: eksisterende CRON-lås og separat registerlås finnes. cbpm-repository.php:749–757 henter feed før registerlås og revaliderer kilde. Kartlegg felles innhentingslås uten å ødelegge registerbeskyttelse.
- R10: eksisterende status/retry/attemptPending gir grunnlag, men full ressursmåling og avbruddsdiagnostikk må verifiseres.
- R11: cbpm-repository.php:759–780 tokenbasert segmentert upload med hash, men commit leser hele filen.
- R12: cbpm-repository.php:263–305 kopierer originalfiler via file_get_contents ved journal, og beholder opptil 30 transaksjonsgrupper. Vurder diskbasert journal/retention uten å svekke rollback.
- Eksport: package-manual-site.mjs:75–79 og website-generator.mjs:190. Optimalisert MAL-motor må verifiseres i generert serverpakke, ikke bare kildefil.

## Målinger
RESOURCE-BASELINE-276.csv: 24 kjøringer med faktiske uendrede PHP-transaksjonsfunksjoner, syntetiske XML-filer og katalogcallback, 22 fullført med hashkontroll, 2 PHP-minnefeil ved 96 MiB. Én måling per scenario; tid/CPU er indikativ. Endret 64,3 MiB XML: ca. 205,7 MiB RSS ved PHP-grense 256 MiB. Ingen målinger av komplett HTTP/DOM/CRON eller hostingkonto. Testskriptene under resource-audit kan brukes som identisk baseline i v277/v278. Testgeneratorens fixture-grense er ikke produksjonsgrense. Minnefeil oppsto ved innlesing av originalfil, ikke bekreftet datatap.

## Prioritert implementeringsplan
1. F61/F58: fjern fullfilkopier i RAM og unødvendig katalogrekonstruksjon; bevar journal, kontrollsummer, lås, atomisitet og rollback. Test faktisk SIGKILL og før/etter på identisk grunnlag.
2. F55/F56/F64: stream HTTP til privat staging; XMLReader med eksisterende normalisering og formatvalidering; hele behandlingskjeden, inklusiv segmentert upload. Ingen avpublisering før komplett validert feed.
3. F57/F59/F60: inkrementell endringsdeteksjon med kilde/identitet, innstillinger og registertilstand; felles lås og kontrollert restart. Ikke innfør gjenopptakelse per bolig eller nye batchprofiler uten dokumentert behov.
4. F62/F63/F65: PHP-kompatibilitet, teknisk diagnostikk, eksport-/oppgraderingsverifikasjon. Reelle målinger av total prosess og konto separat fra PHP memory_limit.

## Ufravikelig fasit
Tre innhentingsmetoder, manuell kun på eksplisitt handling; nye boliger til godkjenning; RedSP solgt kun ved komplett validert fravær og manuell retur; permanente New/Used-kategorier (D18); utleie separat framtidig prosjekt; egne annonser Used, beskytt overstyringer og metadata; ingen permanent leverandørbackup, nye UI-innstillinger eller parallell motor. Ingen fast boligantallsgrense. Handoverens 19 akseptansekrav er lagt til i matrisen; alle åpne eller delverifiserte. Full CRON krever miljø med cURL, DOM, XMLReader og realistiske feeder.
