# WSET v1.0.231 – Workspace Migration & Account Login Fix

Avgrenset feilretting fra v1.0.230. Brukerkonto, kontotype og prosjekttildeling fra lisenssystemet er uendret. Arbeidsområdet er lokal lagringsplass; ingen lokal eierskapsmodell.

- Fjernet `claimLocalWorkspace` fra felles innloggingsflyt for passord, PIN og ny aktivering.
- Fjernet eierskapskontroll ved tilkobling til et eksisterende arbeidsområde. Eksisterende krav til prosjektadministrasjon/redigeringsrettighet ved valg av arbeidsområde og sikker mappekontroll beholdes.
- Fjernet eierskapsmodulen fra program og pakkeliste. Eventuelle eksisterende `Settings/ulm-workspace-owner.json`-filer ignoreres; de blir ikke slettet eller skrevet om.
- Uendrede individuelle rettigheter og kontroll av tildelte distribuerte prosjekter. Lokale utkast beholder eksisterende redigeringsrettighetsmodell. Ingen nye rettigheter, serverendringer eller manifestimport for brukere som allerede har importert 1.0.230-manifestet.
- Eksisterende beskyttelse av ulagrede endringer, lisensvalidering og prosjektets modulkonfigurasjon beholdes.

Installer over eksisterende WSET eller bygg den vanlige Windows-installasjonspakken. Behold arbeidsområdet og lokale lisensdata. Ingen migrering eller godkjenning av eierskap kreves. Dersom kontotypens rettigheter nylig er endret, kan ordinær lisenssynkronisering være nødvendig for å oppdatere lokalt lisensbevis, men dette er ikke et krav for å passere den fjernede eierskapssperren.
