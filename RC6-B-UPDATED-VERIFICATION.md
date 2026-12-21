# WSET v1.0.240 STEP5 RC6-B – videreføring (ikke godkjent)

Grunnlag: de leverte RC6-B / MAL-12 v1.0.74 STEP5 RC4 full-source-arkivene. Ingen endring av versjonsnummer, produktomfang, mal-ID, lisensiering eller design. Ingen overgang til RC6-C.

## Utført
- PHP `cbpm-repository.php`: samme eksisterende transaksjonsjournal lagrer kontrollsummede komplette offentlige projeksjoner før og etter endring. Atomisk erstatning av journalens `state` velger revisjon ved commit. Før commit vises foregående revisjon; etter commit vises ny revisjon også før opprydding av markør. Rollback beholder foregående revisjon. Nytt snapshot omfattes av eksisterende backup-retensjon. Alle aktiverte filer kontrolleres på nytt før commit.
- PHP `cbpm-sync-lib.php` og `json-catalogue.php`: journalversjon 2 krever ny projeksjon for committed state. Skadet eller manglende projeksjon, uverifisert rollback og avvikende journal avvises. Bakoverkompatibilitet for gamle RC6-B-journaler. Ingen permanent reservekatalog ved ordinære feil.
- PHP `cbpm-admin.php`: list/get leses under eksisterende registerlås, og oppdatering av innstillinger/policy leser fersk konfigurasjon etter lås, slik at tidligere metadata ikke overskrives på grunn av foreldet konfigurasjon.
- WSET `property-server-register.mjs`: kontrollerer eksisterende publiseringslås og PHP-recovery-markør før og etter registerinnhenting. Ved observert aktiv lås venter den asynkront inntil 3 sekunder og forsøker ny innhenting. Uverifisert recovery avvises. De to interne pre-activation-validatorene bruker samme eksisterende lås i sin transaksjon, uten å vente på seg selv. Ingen ny serverlås.

## Verifisering
- WSET full Node: 1030 bestått, 92 feilet, 260 hoppet over (1382 totalt). Samme 92 feilede navn som RC6-B. 94/94 målrettede tester, inkludert tre nye tester av kontensjon og recovery.
- MAL-12 full Node: 215 bestått, 0 feilet, 2 hoppet over.
- PHP: 79 beståtte kontrollpunkter i fire skript (inkl. 29 i katalog/journal). Fire andre PHP/XML-skript exit 77 pga manglende utvidelser. 27/27 PHP-serverfiler syntakskontrollert.
- PHP-katalogtesten bruker faktisk katalog, lås, journal og to samtidige PHP-prosesser med simulert XML-parsergrense. Leser bare komplette gamle eller nye projeksjoner i testet aktiveringsvindu; ingen HTTP-/webhotelltest.
- Node v22.16.0 er under deklarert minimum v22.23.4. PHP 8.4 CLI mangler DOM, XMLReader og curl.

## Uoppfylte RC6-B-porter / blokkere
1. Alle eiendomsmutasjoner må bruke samme serverbaserte transaksjonskontrakt. Direkte SFTP-skriveveier for egne boliger, lokal leverandørimport, status-/feltendringer og prosjektmetadata består fortsatt. De er ikke fjernet eller erstattet i denne leveransen.
2. PHP-journalen gir atomisk offentlig projeksjonsvalg under kjent PHP-aktivering, ikke en permanent atomisk revisjonspeker for alle skrivere. WSETs før/etter-kontroll gir ikke full snapshot-isolasjon hvis en hel transaksjon starter og slutter mellom kontrollene. Website kan fortsatt returnere 503 før journalen er klargjort, under SFTP-skriving eller ved uverifisert recovery. Crash-/strømbruddsgjenoppretting ikke godkjent.
3. Eksisterende PHP-admin bruker eget Bearer-token; SFTP-konfigurasjonen gir ikke automatisk dette tokenet (server har hash). Full migrering trenger en verifisert løsning som bruker eksisterende autorisasjon uten ny manuell konfigurasjon. Eksisterende SSH/PHP CLI-støtte kan ikke antas tilgjengelig på alle webhotell. Ingen ny autentiseringsmekanisme er introdusert her.
4. Ekte PHP/XML-integrasjon, autentisert publisering på testwebhotell og Windows-test er fortsatt obligatoriske. Ingen FINAL-merking. Ved langvarig lås kan WSET fortsatt rapportere at registeret oppdateres. Full konsolidering av operasjonsmotor er RC6-C, ikke endret her.

Dette er videre arbeid innen RC6-B, ikke et nytt utviklingstrinn. Ingen overgang til RC6-C før portene er dokumentert oppfylt.
