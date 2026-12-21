# WSET v1.0.312 – Non-Blocking Feed Processing & Queue Performance

Sammen med Property Service 0.4.6. Baseline 1.0.311 / 0.4.5. Avgrenset korrigering, ikke ny arkitektur. Ingen endring av MAL-12, MariaDB-skjema eller møbel/utleie.

- Feedinnhenting er ikke lenger en forutsetning for å lese eksisterende importkø. Separate innhentingsnotater per kategori og kontroll mot sent innkommende svar. Bevarer snapshot ved lesefeil som skrivebeskyttet cache. Lett, kategoriavgrenset statuspolling ved 0.4.6. Publisering beholder servervalidering, revisjon og snapshot-pinning.
- Worker behandler flere leverandører per kjøring, fortsetter etter ordinære jobbfeil og kan kjøres separat for New og Existing. Felles vedlikeholdslås fortsatt eksklusiv. Ingen ukontrollert parallellkjøring innen samme kategori. Planleggingsfeil isoleres per leverandør. Tidsstempler for planlagt worker vises i Server Manager.
- Miniatyrbildet avledes fra allerede lagret `source_data` på den paginerte siden. Galleriet bruker samme HTTPS-projeksjon. Ingen ekstra nedlasting/lagring av alle bilder. Lazy loading beholdes.
- Køstatistikk reduserer antall sammenligningsspørringer. Delvis validerte leverandørgrunnlag viser antall fra tilgjengelige snapshots, tydelig merket. Ubekreftede leverandører blokkerer egne rader, ikke gyldige rader hos andre leverandører. Live SQL-ytelse ikke målt.
- WSETs installasjonspayload er oppdatert til 0.4.6. Eksisterende installasjon skal oppgraderes separat; ordinær nettsidepublisering gjør det ikke. Følg recovery/V312/server-update.md.

## Verifikasjon
51 beståtte målrettede Node-tester, 0 feil, 3 skip (eksterne fixtures); 6 kontrollpunkter i global kø-nettlesertest, 3 i ikke-blokkerende nettlesertest. 24 PHP-filer lint, 3 originale PHP-enhetstestfiler bestått. Tre originale XML-fixtures: 47 boligposter, 1134 HTTPS-bildereferanser kontrollert via XML-trær konvertert med Python og PHP-normalisering/projeksjon (ingen live bildefetch eller PHP XMLReader-test). Serveroppdateringspakken er verifisert for checksums og syntaks. Se logger i recovery/V312.

Ikke full regresjon, Windows/Electron, live MariaDB, cron, live serveroppgradering eller kapasitetsmåling. Lokal PHP mangler PDO MySQL/XMLReader/cURL, og Node-versjon under deklarert minimum. Brukertest nødvendig. Uendret CBPM-utviklingsbinding. Ingen automatisk initialisering eller migrering. Behold eksisterende data/token.
