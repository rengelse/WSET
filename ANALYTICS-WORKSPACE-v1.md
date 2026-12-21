# Website Analytics – oppsett i WSET v1.0.38

## Forutsetninger
- WSET v1.0.38 og original Website Analytics v1.0.1 MODULE ZIP. Velg godkjent global modulversjon under Nettsteder → Moduler.
- PHP 8.3+, HTTPS, PDO SQLite (standard) eller PDO MySQL, privat skrivbar lagring med pålitelig fillåsing og mulighet for vedlikehold. Bruk et testdomene først.
- Webrot må være adskilt fra `app/` og `storage/`. Ikke plasser privat konfigurasjon eller database i offentlig webrot.

## Første installasjon
1. Åpne prosjektet, Innstillinger → Website Analytics, aktiver og lagre prosjektet.
2. Angi nettstedets endelige HTTPS-origin (f.eks. `https://example.com`, uten sti, port eller innloggingsdata). Godkjenn tilkoblingen. WSET oppretter separat lesenøkkel og lagrer den kryptert med Electron safeStorage. Ingen FTP-tilkobling er nødvendig for statistikk.
3. Generer nettstedet. Analytics-filer og samtykkekomponent følger med godkjent Publish-innhold. Preview registrerer ikke data.
4. Gå tilbake til Innstillinger → Website Analytics → Lagre privat serverkonfigurasjon. Gjør dette etter generering, i samme WSET-økt. Lagre filen utenfor WSET-arbeidsområdet. Ikke distribuer den offentlig. Den inneholder hash av lesenøkkelen, ikke selve lesenøkkelen.
5. Publiser den genererte leveransen til testserveren. Opprett privat `storage/analytics/` med tilgang begrenset til serverens PHP-prosess/administrator. Overfør den genererte konfigurasjonen separat med SFTP eller FTPS som `storage/analytics/config.php`. Opprett bare ved første installasjon; erstatt aldri eksisterende konfigurasjon eller database ukritisk. SQLite er standard; MySQL/MariaDB settes opp manuelt etter modulens dokumentasjon.
6. Kjør fra serverens kommandolinje (tilpass sti): `php app/analytics/maintenance.php check`, deretter `php app/analytics/maintenance.php install`. Første kommando er kun preflight; den andre oppretter/validerer databasen. Planlegg `php app/analytics/maintenance.php prune` daglig med cron. Ikke legg vedlikeholdsfilene i webroten.
7. Kontroller at samtykke, avslag og tilbaketrekking fungerer, og gjennomgå personvernerklæring og samtykkekrav før produksjon. Godkjenn måling i en testnettleser og besøk en instrumentert statisk side. Åpne Statistikk i WSET og velg Oppdater. Ingen data vises som reell statistikk før en vellykket API-synkronisering.

## Oppdatering og avaktivering
- Behold `storage/analytics/` ved alle publiseringer, gjenopprettinger og malbytter. WSETs administrerte publiseringsarkiver avviser dette området. Manuell FTP krever egen aktsomhet.
- Ved endringer i sidene: generer en ny separat konfigurasjonsfil, oppdater kun `pages` i eksisterende serverkonfigurasjon, behold serverens øvrige innstillinger. Ikke bytt databasebackend eller identitet uten en kontrollert migrering.
- Ved avaktivering: sett `enabled` til `false` i eksisterende serverkonfigurasjon, slå AV i WSET, lagre, generer og publiser. Behold eksisterende database. Eldre publiserte klientfiler kan fortsatt eksistere på serveren, derfor er serverinnstillingen viktig.
- Lesenøkkel og lokal cache er knyttet til prosjektet i WSETs lokale userData. Automatisk nøkkelrotasjon, domenebytte, nøkkelgjenoppretting og migrering mellom databaser er ikke implementert. Ikke slett lokale innstillinger hvis du trenger eksisterende API-tilgang.

## Omfang og status
Samtykkebasert trafikkmåling på instrumenterte statiske HTML-sider: estimerte besøk per nettleserfane, sidevisninger, side-ID, språk, trafikkilde og enhet. Ikke unike personer, eiendomsannonser, dynamiske PHP-detaljsider, søk eller AI-samtaler. Automatisk oppdatering ved åpning av Statistikk og hvert femte minutt mens siden er aktiv, samt manuell oppdatering. SQLite-cache per prosjekt, intervaller 7/30/90 dager, siste vellykkede rapport beholdes ved API-feil.

Modulens 1.0.1-publiseringsfiler er låst til kontrollerte SHA-256-hasher. Programdelen kjøres ikke fra importert kode; første dashboard/API-adapter ligger i WSET Core. En ny modulversjon krever godkjenning av kontrakt og integrasjon. Ingen nye mal- eller modulpakker er nødvendige for denne versjonen.

Lokal QA: 439/455 pass, 16 skip, 0 fail; 13/13 målrettede tester. Chromium med simulert IPC/transport/lagring. Faktisk Node SQLite-cache og offline generering med to maler. Ikke verifisert: Windows/Electron safeStorage, PDO SQLite/MySQL på PHP-server, live HTTPS eller produksjonsbygging med Astro. Bruk staging før produksjon.

### Explicit installation after server deletion (WSET 1.0.370)

Use **Opprett ny Analytics-installasjon** in the existing Server setup and
recovery section only after intentionally discarding historical server data.
It is distinct from reconnect/recovery and ordinary updates. The authorized
host checks empty private storage, confirms the exact target, and rechecks
under the publication lock. Existing or orphaned files, known MySQL storage
and unsafe paths are rejected. The fresh encrypted candidate uses the local
project identity, isolates the previous report cache, and is promoted only
after the authenticated report and unauthorized-access checks succeed.
A failed post-transfer check retains the old local connection and the pending
encrypted candidate for the existing recovery flow. Deleted server history
is not restored. This does not modify the Analytics module or consent policy.
