# WSET v1.0.85 – Publication Pipeline & Template Alignment

## Omfang

Denne versjonen oppdaterer **bare WSET**. Ingen nettsidemaler, mal-arkiver, maldesign, CSS eller PHP-kildefiler i separate malpakker er endret. Eventuelle endringer som må gjøres i selve malene samles i et senere arbeid, etter at WSET er ferdig.

## Felles eksportkontrakt

En nettside generert av WSET skal bruke én privat struktur:

- `storage/imports/Property/New/`
- `storage/imports/Property/Existing/`
- `storage/imports/Property/Existing/images/`
- `storage/imports/Interior/Furniture/`

WSETs avsluttende validering av **to separate ZIP-er**, `Publish` og Backup/gjenoppretting, samt **FTP/SFTP-nettsidepublisering**, kontrollerer den samme kontrakten.

- Krevde kataloger må finnes som tomme katalogoppføringer. Tomme kataloger er gyldige ved første publisering.
- Flate importbaner, som `storage/imports/Existing/` og `storage/imports/Furniture/`, avvises i den **ferdige nettsideeksporten**.
- Møbelkatalog, pakke-data, bilder og fragmenter skal ikke lekke inn i nettsidens generelle ZIP eller ordinære nettsidepublisering. Disse overføres separat fra Møbelpakker.
- WSET fjerner separat møbelinnhold *før* den første valideringen, slik at dagens maler fortsatt kan brukes inntil de oppdateres.
- Egen prosjektbackup og manuelle XML-leverandørdata er ikke del av denne oppryddingen og har fortsatt sine eksisterende oppgaver.
- Eksisterende sikkerhets-, module- og runtime-validering gjøres fortsatt før selve FTP/SFTP-overføringen.

## Midlertidig maltilpasning

WSET beholder foreløpig sin interne oversetting av private stier som produseres av dagens malbyggere, og sin nødvendige PHP-runtime-tilpasning. Dette er en avgrenset eksportadapter, **ikke** støtte for gamle prosjekter eller gamle lagringsformater. Den fjernes eller forenkles først når nettsidemalene senere produserer gjeldende struktur direkte.

## Tester og avgrensning

- Fire nye regresjonstester kontrollerer tomme arkiver, påkrevde kataloger, avvisning av flate stier og lekkasje av møbeldata.
- Eksisterende FTP/SFTP-, `Publish`-, backup-, XML-, møbel- og sikkerhetstester er videreført og oppdatert for gjeldende struktur.
- Faktisk overføring til webhotell og full Windows-installasjon er ikke verifisert i utviklingsmiljøet.

**Ingen UI-endringer, ingen nye menyer, ingen kundesystem, ingen endringer i nettsidemaler.**
