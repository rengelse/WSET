# Property Service v0.4.8 – installasjon på CBPM

Oppdatering fra v0.4.7. Godtar også de eksakte manuelle hotfixene fra feilsøkingen (`worker-lib.php`: `c+`, `public-catalogue.php`: `Pdo\Mysql::ATTR_USE_BUFFERED_QUERY`), hver for seg eller sammen. Andre ukjente filendringer avvises. Ingen database-, SQL-, prosjekt- eller MAL-12-endringer. Ingen nye cron-jobber.

1. Lukk WSET og deaktiver begge eksisterende Property Service-jobbene i Alwaysdata midlertidig. La en eventuell pågående jobb fullføre. Ikke slett låsefilen.
2. Overfør `WSET-Property-Service-v0.4.8-UPDATE.zip` til `/home/cbpms/`.
3. Kjør som SSH-bruker `cbpms`:

```bash
cd ~
unzip WSET-Property-Service-v0.4.8-UPDATE.zip
bash ~/Property-Service-v0.4.8-UPDATE/upgrade.sh
```

Skriptet verifiserer pakkens SHA-256, PHP-syntaks, kontobinding, fillås, eksisterende runtime og DB-skjema. Ny runtime klargjøres separat, kontrolleres og byttes inn med sikkerhetskopi og rollback ved mislykket sluttprobe. Ingen SQL-migrasjon kjøres. Avbryt dersom en ukjent fil rapporteres. Backupmappen oppgis ved vellykket installasjon. Skriptet er begrenset til CBPM-utviklingskontoen, ikke CB1.

4. Installer WSET v1.0.314 over v1.0.313 (eller FULL SOURCE i separat programmappe). Oppdater begge komponenter; ikke publiser nettsiden på nytt.
5. Aktiver de to eksisterende cron-jobbene igjen, uendret:

```text
php /home/cbpms/app/property-service/worker.php --schedule --category=New
php /home/cbpms/app/property-service/worker.php --schedule --category=Existing
```

6. Åpne WSET, kontroller serverversjon 0.4.8, eksisterende publiserte eiendommer og importkø. Lagre uendret innstilling eller endre bare intervall/navn/modus, og bekreft at gyldige data fortsatt kan behandles. Kontroller Historikk for begge kategorier og at nettsiden fortsatt viser eiendommer, også på forsiden. Test MediaELX med faktisk gyldig leverandøradresse. Ingen eksisterende publiserte boliger skal republiseres for å teste oppdateringen.

**Merk:** Et allerede foreldet snapshot fra tidligere versjoner blir ikke automatisk erklært gyldig hvis kildeidentitet ikke kan bevises. Ny, vellykket innhenting kan være nødvendig én gang for det berørte datasettet. Historiske leverandørposter slettes ikke automatisk.

Ved feil i installasjon: behold cron av, send terminalutskriften. Ikke slett runtime, database eller config.json. Ved feil i live funksjon etter fullført installasjon, ta vare på sikkerhetskopien og diagnostiser før videre endringer.
