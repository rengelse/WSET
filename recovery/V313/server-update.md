# Property Service v0.4.7 – oppdatering på CBPM

Krever eksisterende Property Service v0.4.6. Lukk WSET og sett begge Property Service-cronjobbene på pause; vent til eventuell aktiv worker er ferdig. Ta ordinær backup. Overfør ZIP til `/home/cbpms/` (ikke www). Kjør på SSH:

```bash
cd ~
unzip WSET-Property-Service-v0.4.7-UPDATE.zip
bash ~/Property-Service-v0.4.7-UPDATE/upgrade.sh
```

Skriptet kontrollerer filer, SHA-256, PHP-syntaks, workerlås og eksisterende DB-binding før/etter staging; ved feil under aktivering forsøker det å gjenopprette forrige runtime. Hvis kontrollen av eksisterende v0.4.6 feiler, stopp og send feilen; ikke tving overskriving. Ingen ny konfigurasjon, SQL-import, skjemaendring, nettsidepublisering eller endring av cron-kommandoer. Tidligere runtime beholdes som privat backup i app/.property-service-v046-backup.*. Ikke slett den før brukertest.

Aktiver begge eksisterende cron-jobber på nytt. Installer WSET v1.0.313 over v1.0.312 (eller bruk FULL i ny programmappe). Kontroller serverversjon 0.4.7 i Server Manager. Åpne New og Used uavhengig. Hvis Used ikke har gyldig aktivt snapshot for gjeldende feedadresse/omfang, må en gyldig innhenting gjennomføres først. En allerede foreldet revisjon fra tidligere versjoner kan ikke automatisk godkjennes uten å kjenne tidligere kildeadresse; kjør én ny innhenting for den aktuelle leverandøren. Innhentingsfeil alene blokkerer ikke gyldige data i gjeldende snapshot. Avslag og restriksjoner på den enkelte bolig beholdes; manglende bolig i ufullstendig feed er ikke bevis på bortfall. Det skal ikke vises statuslinjer eller kontrollknapper over kategoriknappene.

Eksisterende cron (uendret):
```bash
php /home/cbpms/app/property-service/worker.php --schedule --category=New
php /home/cbpms/app/property-service/worker.php --schedule --category=Existing
```

Live MariaDB, faktisk serveroppgradering og Windows/Electron er ikke verifisert. Testgrunnlaget er lokalt PHP, simulerte PDO/IPC-svar og nettlesertester. Ingen automatisk godkjenning av tidligere stale snapshot.
