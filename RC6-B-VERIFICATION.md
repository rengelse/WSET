# RC6-B – Unified Transaction Engine (ikke endelig godkjent)

Grunnlag: WSET v1.0.240 STEP5 RC6-A og MAL-12 v1.0.74 STEP5 RC3. Produktomfang, mal-ID, nominelle versjoner, eksisterende serverstruktur og lisensiering beholdes. Ingen produksjonssetting.

## Endringer
- PHP: `server/property/repository/cbpm-repository.php`: eksisterende `cbpmRepoCommit` og transaksjonsjournal gjenbrukes for leverandørpris, feltoppdatering, skjuling av manglende boliger og eldre cron-import. Pris- og feltoppdateringer samles per leverandør og handling, maksimalt 200 per transaksjon. Alle valgte elementer valideres før skriving. Tidligere offentlig katalog lagres med kontrollsum i eksisterende private transaksjonsbackup. Ny offentlig projeksjon kontrolleres før commit.
- PHP: `server/property/repository/cbpm-admin.php`: autentiserte batch-operasjoner og capability `bulkChanges`. WSET: `designer/core/property-url-feeds.mjs` og `designer/main.cjs`: grupperer PHP-styrte endringer, validerer prosjekt, rettigheter, SHA-256 og eksakt resultat. Usikkert svar blir ikke automatisk forsøkt på nytt.
- PHP: `server/property/sync/cbpm-sync-lib.php` og `server/property/runtime/json-catalogue.php`: kjent pågående PHP-transaksjon kan vise verifisert forrige offentlig katalog. Ordinære registerfeil skjules ikke med gammel katalog. Rollback bruker eksisterende transaksjonsjournal.

## Testresultater
| Test | Resultat |
|---|---|
| WSET full Node-test | 1027 bestått, 92 feilet, 260 hoppet over (1379 totalt) |
| WSET nye batchtester | 4/4, simulert PHP-backend |
| MAL-12 full Node-test | 215 bestått, 0 feilet, 2 hoppet over |
| PHP-katalog/transaksjon | 18/18, ekte PHP-katalog/journal/lås, simulert XML-parsergrense |
| PHP øvrige fullførte skript | 39 beståtte kontroller (12+20+7) |
| PHP-syntakskontroll server | 27/27 |
| PHP XML-testskript | 4 avbrutt med exit 77 pga manglende DOM/XMLReader; ikke bestått |

Samme 92 feilede testnavn som RC6-A. Ingen tester slettet. Node v22.16.0 er under deklarert minimum (22.23.4). PHP 8.4.24 CLI, mangler DOM, XMLReader og curl. Ekte XML-batchtest `scripts/test-rc6b-real-xml-batch.php` er inkludert, men ikke kjørt forbi miljøkontrollen. Se rålogger i full-source-pakkene.

## Godkjenningsporter
- PHP-konsolidering: implementert i angitte veier. Ekte XML-batch og autentisert webhotell-integrasjon gjenstår.
- Én transaksjonsmotor for alle eiendomsoperasjoner: IKKE oppfylt. Direkte SFTP-skriveveier for egne boliger, lokale leverandøroperasjoner og operatør-/prosjektmetadata gjenstår. De beholdes midlertidig fremfor å fjerne funksjoner uten verifisert erstatning.
- Atomisk aktivering av komplett registerrevisjon: IKKE fullt oppfylt. Snapshot av tidligere offentlig katalog under kjent PHP-aktivering er verifisert med simulert XML-grense. Ingen felles atomisk revisjonspeker på tvers av alle skrivere. Før/etter aktivering og SFTP-skriving kan gi HTTP 503. Ved ikke-verifiserbar rollback eller prosesskrasj kan manuell gjenoppretting fortsatt kreves.
- Ingen overgang til RC6-C før disse RC6-B-portene er oppfylt. Ingen ny funksjonalitet, ny server, databasekrav eller redesign. Full Windows-/webhotell-verifisering gjenstår.
