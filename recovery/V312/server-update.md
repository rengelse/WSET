# Property Service 0.4.6 – kontrollert CBPM-oppdatering

Kun eksisterende CBPM-utviklingsinstallasjon 0.4.5. Oppdateringen endrer åtte runtimefiler, ikke MariaDB-skjema, API-token, config.json, leverandører, snapshots eller www. WSET 1.0.312 kreves for de nye status- og brukerflatefunksjonene. MAL-12 1.0.96 beholdes.

1. Lukk WSET. Sett eksisterende Property Service cron på pause. Ikke kjør manuelle workere under oppdateringen. Behold databasebackup etter ordinær rutine.
2. Overfør ZIP til `/home/cbpms/` via SFTP. Ikke pakk ut i www. På SSH:

```sh
cd ~
unzip WSET-Property-Service-v0.4.6-UPDATE.zip
bash ~/Property-Service-v0.4.6-UPDATE/upgrade.sh
```

Skriptet sjekker SHA-256 for payload og alle kjente runtimefiler, PHP-syntaks, eksklusiv workerlås, eksisterende skjema/prosjektbinding (read-only), staging og ny runtime. Det avviser ukjente eller delvis endrede filer. Ved feil etter aktivering forsøker det å gjenopprette forrige runtime. Original runtime beholdes som privat backup i app/.property-service-v045-backup.*. Ikke slett backupen før praktisk test. Ved avvik stopp og send feilmeldingen; ikke tving overskriving. Skriptet er ikke kjørt mot live CBPM i testmiljøet.

3. Installer WSET 1.0.312, åpne prosjektet på nytt, kontroller API-versjon i Server Manager.
4. Opprett to cron-jobber på Alwaysdata (hvert minutt dersom tilgjengelig):

```sh
php /home/cbpms/app/property-service/worker.php --schedule --category=New
php /home/cbpms/app/property-service/worker.php --schedule --category=Existing
```

Ikke kjør en tredje, felles Property Service-worker i tillegg. Ved behov for å spare ressurser kan kun felles `--schedule` brukes, men kategoriene vil da behandles sekvensielt. De nye kategoriworkerne har hver sin lås; samme kategori kan ikke overlappe. Hver kjøring behandler maks åtte leverandørjobber og starter ikke ny jobb etter 60 sekunders budsjett; en påbegynt jobb avsluttes innen eksisterende transport-/parsergrenser. Dette er ikke en hard 60-sekunders tidsgrense for hele prosessen. Samtidige workere kan øke samlet minnebruk. Kontroller faktisk ressursbruk.

5. For første manuelle kontroll, når cron er satt på pause:

```sh
php /home/cbpms/app/property-service/worker.php --category=New
php /home/cbpms/app/property-service/worker.php --category=Existing
```

`NO_QUEUED_JOBS` er normalt når køen er tom. `WORKER_BUSY` betyr at låsen holdes. `WORKER_SUMMARY` viser behandlede og feilende jobber. Ordinær leverandørfeil stopper ikke neste tilgjengelige leverandørjobb. Fatal database-/runtimefeil kan fortsatt stoppe en kjøring. Planlagte kjøringer viser sist start/slutt i WSET Server Manager. Tidsstempel beviser ikke i seg selv at cron er riktig konfigurert.

Ingen ny XML-import er nødvendig for miniatyrbilder fra eksisterende snapshot. Test liste/kort/detalj og at gyldige boliger fortsatt kan behandles dersom annen leverandør feiler. Publisering kontrollerer fortsatt snapshot og rettigheter. Feedens coverage kan være unknown selv om XML er validert; dette skal ikke tolkes som bekreftet fullstendighet.
