# WSET v1.0.268 – Smart Feed Operations & Notification Center

Testkandidat fra v1.0.267 FULL SOURCE. F40–F47 tilføyd. Ingen MAL/PHP-endring.

## Implementasjon
- Oppdater kø er eksplisitt innhentingshandling: kjører eksisterende URL-sync per aktiv, konfigurert leverandør i valgt New/Used-kategori når brukeren har feedkonfigurasjonsrettighet. Uten denne rettigheten leses køen. Feil rapporteres samlet; øvrige leverandører forsøkes uavhengig. Deretter leses eksisterende serverkø. Kategoriene deler fortsatt lesemotor; bare valgt kategori innhentes. Synkroniser nå i innstillinger forblir en eksplisitt handling. Ingen ny XML-parser eller lokalt autoritativt register.
- Rutinemessig driftsoversikt leser eksisterende register-/kødata; full køberegning krever aktiv eiendomsvisning eller eksplisitt oppdatering. Ved manglende cache kan Oversikt vise ukjente tall framfor å starte tung køberegning. Fanebytte gjenbruker projeksjonen. Ved retur til Eiendommer verifiseres servermål igjen. Planlagt WSET-innhenting (bare local) beholdes, og rutinemessig jobbvisning skjules. Eksisterende ressurssperrer for samtidige skriveroperasjoner og prosjektbytte beholdes av hensyn til dataintegritet.
- Varslingssenter: slett enkelt, slett leste, slett alle med bekreftelse. Server-/feedstatus uten endringer genererer ikke nytt snapshot-varsel. Aktive observasjoner grupperes; slettede, uendrede aktive varsler kommer ikke automatisk tilbake. Aktivitetsloggen beholdes, inklusive gamle poster. Ingen automatisk sletting av historiske varsler. Bekreftede pris-/solgtresultater fra WSET-innhenting og batchpubliseringsresultater registreres samlet; faktiske feil ved handling grupperes. Cron-resultater utenfor WSET er ikke fullstendig verifisert.

## Verifisering
- 7 nye Node-tester bestått. Siste målrettede kjøring 41/41 (inkludert tidligere kø-/publiserings- og gate-tester).
- 4 Chromium-tester bestått (2 nye + 2 regresjonstester, simulert IPC). Ingen leverandørinnhenting ved fanebytte; riktig kategori ved Oppdater kø; slettefunksjoner.
- Før siste flytting av varslingskoden: bred kjøring av de 1613 eksisterende testene ga 1234 bestått, 113 feilet, 266 hoppet over. Det ene nye avviket skyldtes manglende varslingsbinding i den isolerte F29-handlerharnessen. Varslingskoden ble flyttet ut til det felles IPC-laget; F29 og 40 øvrige målrettede tester består deretter. Full suite er ikke kjørt på nytt etter denne justeringen; de 112 historiske avvikene er fortsatt åpne. Ingen gamle tester omskrevet.
- Node 22.16.0 under programmets deklarerte minstekrav. Faktisk Windows/Electron-drift, oppstartstid, serverpublisering, full leverandørfeed, faktisk samtidighet og Mediaelx-format ikke verifisert. Ikke produksjonsgodkjent. Ingen forbedringspunkter endelig lukket.

## Praktisk verifisering
1. Manuell via feed: start WSET, åpne prosjektet og feedfanen. Ingen leverandørinnhenting før Oppdater kø; eventuelle eksisterende serverboliger kan leses.
2. Oppdater kø i New/Used: bare aktiv kategori hentes; prøv gjentatt klikk. Kontroller feilvisning dersom en kilde feiler.
3. Automatisk via WSET: vent på planlagt jobb; kontroller at lokal redigering fortsetter. Servermodus: eksisterende cron-regler gjelder.
4. Varslingssenter: slett ett, leste eller alle; kontroller etter omstart at sletting består og aktivitetsloggen er uendret.
5. Bruk eksisterende kompatibel PHP-motor. Ingen ny PHP-patch nødvendig for endringene her; gamle serverbegrensninger kan fortsatt påvirke innhenting/publisering.

47 forbedringspunkter, 58 pipelines, 155 akseptansescenarier. F40–F47 delverifisert, ikke lukket.
