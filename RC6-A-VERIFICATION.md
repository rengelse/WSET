# WSET v1.0.240 STEP5 RC6-A / MAL-12 v1.0.74 STEP5 RC3

Testleveranse, ikke FINAL. Grunnlag: RC5-D, MAL-12 STEP5 RC2 og Full WSET Audit RC5-D. Ingen produksjonssetting, ny lisensrettighet eller endring av mal-ID.

## Endringer og avgrensning

- P0-01: `designer/core/property-server-register.mjs` og `server/property/sync/cbpm-sync-lib.php` validerer offentlige ID-er, eksplisitte reservasjoner og duplikater, også før filtrering av arkiverte boliger. WSET kontrollerer prospektive XML-endringer i registertransaksjoner og egne boligplaner; PHP bruker samme identitetsregel i offentlig katalog og administrativt register. Ikke alle eldre skriveveier er konsolidert.
- P0-02: ugyldige operatørmetadata og manglende metadata i etablerte registre avvises. WSET avviser også tap av tidligere kjent operatørhash. Et uinitialisert eldre register uten konfigurasjon kan fortsatt mangle metadata; sikker migrering gjenstår. Ikke rekonstruer statusregister automatisk.
- P0-03: PHP-katalogens lesing bruker eksisterende `.wset-transfer-publication-lock`, og kontrollerer recovery-markør. WSETs eksisterende låseerverv venter avgrenset. Dette er en midlertidig konsistensbeskyttelse, ikke immutable revisjoner. Katalogen kan returnere 503 under skriving; PHP må ha nødvendige rettigheter i kontomappen. Ingen automatisk fjerning av andres lås. Langvarig konflikt og avbrudd trenger videre behandling.
- P0-04: PHP-repositoriet bruker eksplisitt endringssett for manuelle feltendringer og valgte pris-/feltoppdateringer. Andre skriveveier (bl.a. cron/generell administrativ import) gjenstår; én felles transaksjonskontrakt er ikke ferdig.
- `designer/main.cjs`: registervisning knyttes til faktisk tilkoblingsidentitet, også etter innhenting. Full reconnect-/prosjektbyttetest gjenstår.
- `cbpm-xml-folders.php`: begge målmapper mangler eller mappe er uleselig => feil; eksisterende tom mappe => gyldig tomt register. `listing.php` initialiserer kartmodus også ved feil.
- `scripts/rc6-test-preflight.mjs`: rapporterer Node/PHP-versjon, PHP-utvidelser og manglende dependency-lockfile. Reproduserbart miljø er ikke ferdig etablert.

## Testresultater

| Test | Audit RC5-D | RC6-A |
|---|---:|---:|
| WSET bestått | 1017 | 1023 |
| WSET feilet | 92 | 92 |
| WSET hoppet over | 260 | 260 |
| MAL-12 bestått | 214 | 215 |
| MAL-12 feilet | 1 | 0 |
| MAL-12 hoppet over | 2 | 2 |

WSET: 1375 testresultater, samme multiset av feilede testnavn som audit. MAL: 217 testresultater. 39 direkte PHP-kontroller (20 identitet/lås, 7 integritet, 12 rollback) bestått. 10 separate policykontroller bestått. PHP-syntaks: 28 filer under server/public bestått. Node-identitetstester 19/19. Faktisk PHP-katalog testet med simulert XML-lesing: arkivert bolig skjult, korrupt metadata gir 503, aktiv skrivelås gir 503, og lesing gjenopptas etter frigivelse. Full XML-paritet, bulk-godkjenning og universell PHP-feedtest hoppet over (exit 77); mangler DOM, XMLReader og curl. Node 22.16.0 er under deklarert minimum 22.23.4; PHP 8.4.24. Manglende package-lock.json. Windows/Electron, faktisk webhotell, signerte modulressurser og ekstern lisensserver er ikke fullt verifisert.

Tre eldre PHP-katalogtestfiksturer bruker nå faktiske PHP-hjelpefunksjoner med simulert XML-grense i stedet for tomt hjelpebibliotek. En WSET-fixture for en urelatert operatørbeslutning er endret fra ugyldig nøkkel `other` til gyldig `new--other:B`; bevarings- og revisjonsassertions beholdt. PHP bulk-fixture initialiserer operatørmetadata. Ingen test slettet.

## Pakker og bruk

Kildepakker inneholder nye tester og rålogger under `qa-logs/step5-rc6-a/`. Originale pakkeoppføringer beholdt. MAL-12 template importert i et tomt WSET-malbibliotek, ID `property.mediterranean-essence`, versjon 1.0.74, supported=true. Eksisterende bibliotekoppføring med samme ID/versjon og annet innhold må håndteres etter ordinær testmal-oppdateringsrutine; ikke slett prosjektdata. ZIP-integritet kontrollert. Oppdater WSET og MAL-12 på testmiljøet sammen; ta backup av register og operatørmetadata før testpublisering. Ikke omgå integritetsfeil ved å nullstille metadata.

## Videre arbeid

Felles serverbasert transaksjonskontrakt og atomisk revisjonsaktivering; utfasing av parallelle skriveveier; konsolidering av operasjonsmotor og prosjektbundet jobbidentitet; inkrementelle registerrevisjoner; gamle XML-mekanismer; 92 feil og 260 hoppede WSET-tester; full faktisk PHP/Windows/serververifisering. Ingen FINAL.
