# WSET v1.0.226 – License-Based Content Publishing

Bygger på v1.0.225. Godkjent layout er beholdt; overskriften er nå Manuell innholdspublisering. Alle fire kort vises uansett lisens. Manglende lisensrettighet gir hengelås og sperret publiseringsknapp. Prosjektets eventuelle inaktive katalogfunksjoner vises separat som Ikke aktivert. Tilkoblingsstatus og pågående overføringer endrer ikke lisensrettighetene.

| Funksjon | Funksjonsrettighet |
|---|---|
| Nybygg | publish.newbuild |
| Bruktboliger | publish.resale |
| Møbelpakker | publish.furniture |
| Utleiekatalog | publish.rental |

Rettighetene må være eksplisitt tildelt i lisensens effektive funksjonsliste, i tillegg til project.manage. Ingen kontotype eller website.edit gir automatisk disse fire rettighetene. Individuelle overstyringer i lisenssystemet gjelder. Kontrollen kjøres i Electron main ved klargjøring og start (inkl. ny validering før overføring); PIN kan ikke erstatte en manglende lisensrettighet. Felles publiseringsdialog brukes også fra Eiendommer og Møbelpakker. Rettigheter som fjernes ved lisensoppdatering sperrer nye handlinger; allerede startede jobber avbrytes ikke automatisk. Eksisterende validerte lokale lisenssnapshot følger eksisterende offline-policy.

## Oppgraderingsrekkefølge

1. Behold License & Product Manager 1.8.1 og Universal License Server 1.0.1. Ta sikkerhetskopi av lisensdatabase/arbeidsområde som vanlig.
2. I License & Product Manager: Produkter → Importer manifest. Velg WSET-Program-Manifest.json fra denne pakken. Bruk samme produkt-ID `wset`. Importen legger til fire funksjoner under Publisering og beholder eksisterende matrise og tildelinger.
3. Åpne WSET-produktet → Kontotyper. Tildel ønskede publiseringsrettigheter til Standard, Professional og Enterprise, og lagre. Ingen nye rettigheter er tildelt automatisk, heller ikke Enterprise. Dette er et bevisst valg for å unngå utilsiktede tilganger. Gjør dette før utrulling, ellers blir de fire kortene låst.
4. Installer WSET 1.0.226. Bruk kontoens Synkroniser lisens-funksjon med servertilkobling slik at eksisterende klienter får oppdatert signert lisens. Kontroller tildeling før publisering.

## Avgrensning

Full nettstedspublisering beholder website.edit og PIN; automatisk XML-feedsynkronisering, generell FTP-administrasjon for autoriserte redaktører, katalogredigering og eksisterende prosjektfiler er ikke endret. De fire nye rettighetene gjelder WSETs manuelle, kategoribaserte publiseringsoperasjoner, ikke et generelt serverfilsystem-ACL. Ingen endringer i lisensserver eller License Manager er nødvendig for å registrere og tildele rettighetene.

## Verifisering

59 utvalgte Node-tester: 49 bestått, 0 feilet, 10 hoppet over (malarkiv ikke tilgjengelige). 3 Chromium-scenarioer med simulert IPC bestått. Faktisk manifestimport og kontotypetildeling testet mot kildekoden i begge lisensprogrammer med midlertidig SQLite-database. Windows-installasjon og live webhotell ikke testet. Se TESTRESULTATER-v1.0.226.md og qa-logs/v1.0.226*.
