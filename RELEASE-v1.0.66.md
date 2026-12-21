# WSET v1.0.66 – Universal Contact & SMTP Configuration

## Omfang

Leverandøruavhengig SMTP-oppsett under **Innstillinger → Kontaktskjema** for hvert WSET-nettsted.

- SMTP-server, port, kryptering (STARTTLS eller SSL/TLS), brukernavn, avsender og mottaker.
- Passord/app-passord krypteres lokalt med Electron `safeStorage` per WSET-prosjekt-ID og er **aldri** med i `website.json`, mal-/prosjekt-ZIP, `01-WWW.zip`, `02-UTENFOR-WWW.zip` eller Publish/Backup.
- Ekte SMTP-test fra PC: TLS-sertifikatkontroll, `AUTH PLAIN` eller `AUTH LOGIN`, valgfritt testbrev.
- Ved **direkte publisering via SFTP/FTPS** installerer WSET SMTP-oppsettet som privat `cbpm-contact-config.php` i valgt kontomappe **utenfor webrot**. Publiseringstransaksjonen verifiserer innhold og håndterer rollback. Den private serverfilen er ikke del av nettsideeksport eller lokal arkivbackup.
- Uten WSET-administrert SMTP-oppsett beholdes eksisterende manuell serverkonfigurasjon (bakoverkompatibilitet).
- Kontaktmodulens eksisterende PHP/PHPMailer brukes uendret. Alle kjente CBPM-maler bruker samme private `cbpm-contact-config.php`-kontrakt.

## Oppsett i Windows WSET

1. Åpne nettsted → **Innstillinger → Bedriftsprofil** og legg inn bedriftens e-post.
2. Under **Innstillinger → Kontaktskjema** registreres leverandørens SMTP-data og lenken til personvernerklæringen.
3. Lagre SMTP-passordet kryptert, og lagre selve nettsideprosjektet.
4. Bruk **Test SMTP-tilkobling** og **Send testmelding**. Dette tester SMTP fra PC-en, ikke selve PHP-kontaktskjemaet på webhotellet.
5. Velg skjemamodus `Aktivt – PHP/SMTP` og kontroller at PHP 8.2+ og PHPMailer er klare i nettsidens `server/contact/vendor` før generering.
6. Generer nettsiden og **publiser direkte med SFTP/FTPS**. WSET inkluderer automatisk privat konfigurasjon når en prosjektspesifikk SMTP-server og lokalt lagret passord finnes.
7. Test en reell henvendelse fra publisert nettside. Verifiser mottak, spammappe, serverlogg og PHPMailer-runtime.

## Viktige begrensninger

- **Vanlig manuell ZIP-eksport inneholder aldri passordet.** Ved manuell/ekstern publisering må privat SMTP-konfigurasjon installeres separat på serveren. Bare direkte publisering via WSET konfigurerer dette automatisk.
- Ingen ukryptert SMTP, STARTTLS-nedgradering eller FTP-automatisk installasjon av passord. Direkte publisering med SMTP krever SFTP/FTPS.
- SMTP med app-passord eller vanlig SMTP AUTH PLAIN/LOGIN over TLS støttes. OAuth2- og API-only-leverandører krever egen adapter.
- Passord er knyttet til den lokale WSET-installasjonen/prosjekt-ID. Ved flytting til en annen PC, ny prosjekt-ID eller tap av operativsystemets nøkkel må passordet registreres på nytt.
- Hvis flere nettsteder deler samme server-kontomappe og `cbpm-contact-config.php`, deler de samme private fil. Bruk egne kontomapper per nettsted for korrekt isolasjon.
- **Live leverandør-/webhotelltesting og Windows Electron-installer er ikke gjennomført i dette miljøet.** Bygg/installér på Windows før produksjonsbruk. En simulert SMTP-server og simulert SFTP-publisering er kontrollert.
- Vær oppmerksom på at nettsidemalens PHP runtime fortsatt trenger Composer/PHPMailer. Denne WSET-versjonen installerer ikke denne avhengigheten automatisk.

## Verifikasjon

- `node --test tests/*.test.mjs`: **599 tester, 444 bestått, 155 hoppet over, 0 feilet**.
- Tilsvarende kildekode-test verifiserer per-prosjekt kryptert passordlager, private PHP-konfigurasjoner og separat offentlig/private ZIP.
- Simulert SFTP-publisering bekrefter plassering, oppdatering og verifisert publiseringsløp.
- Lokale SMTP-servertester: direkte TLS + AUTH + testbrev og STARTTLS + AUTH, begge bestått (sertifikatkontroll aktivert).

## Installasjon fra kildekode

Denne ZIP-en er full kildekode, **ikke en installérbar oppdatering i WSETs malbibliotek**.

Windows / Node.js >=22.23.4:

```powershell
npm install
npm run designer
```

For å bygge Windows-installer (krever alle lokale byggeavhengigheter):

```powershell
npm run dist
```

Publiser bare verifisert installer sammen med `latest.yml` og `.blockmap`, etter WSETs eksisterende release-prosess.
