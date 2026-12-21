# WSET v1.0.319 – Shared Project Configuration Integration

Basert på WSET v1.0.318, Universal License Server v1.0.5 og License & Product Manager v1.9.1. Property Service v0.4.8 og eksisterende MAL-12 beholdes. Ingen nye avhengigheter, rettigheter eller manifestendringer.

## Integrasjon
- Server Manager → Tilkoblinger → Delt prosjektkonfigurasjon. Visning for prosjektadministrator med project.manage, project.admin og server.manage, og kun for et tildelt prosjekt med verifisert eksisterende distribusjonsbinding. Lokale prosjekter uten slik binding kobles ikke automatisk til en serverregistrering.
- Hent status manuelt gjennom eksisterende autentiserte, enhetssignerte program-API `project.configuration.status`. Program/kunde avledes på serveren. WSET kontrollerer returidentitet og revisjon. En lokal offline-økt uten aktiv online-økt kan ved eksplisitt handling autentisere samme konto og enhet med kontopassord; midlertidig økt avsluttes etter kontroll. Ingen passordlagring eller ny polling. Online-rettigheter kontrolleres i tillegg til lokale rettigheter. Ingen administratortoken i WSET.
- Vis felt for valgt eksisterende serverprofil. Kandidatmodell: schemaVersion 1, serverProfile med name, protocol, host, port, tlsMode, remoteRoot, accountRoot, webRoot. Dette er en lokal feltmodell for vurdering, ikke en godkjent kontrakt for distribusjon. Ingen brukernavn, passord, SSH-nøkkel/-sti, lokal filsti, sertifikat-/vertsfingeravtrykk, API-token, databaseforbindelse, oppgaveadapter, Password Vault eller XML-feed-innstillinger inkluderes.
- Lokalt migreringsforslag opprettes/erstattes kun etter fersk status (maks 5 min, bundet til prosjektøkt) og eksplisitt bekreftelse i main-prosess. Felt og kontekst kontrolleres på nytt etter bekreftelsen. Hvis serveren allerede har konfigurert dokument, blokkeres klargjøring: innholdet kan ikke leses og sammenlignes. Avbrutt bekreftelse endrer ingenting. Ingen automatisk anvendelse av forslag.
- Forslaget lagres utenfor prosjektet i Electron userData/shared-project-configuration-v1 med OS-kryptert lagring (safeStorage), isolert per lisensserver/program/kunde/prosjekt/konto/lisens. Ingen ukryptert fallback. Eksisterende prosjektfiler og lokale profiler beholdes. Status for den eksterne revisjonen er midlertidig; forslaget kan vises offline, men ny status krever online-økt. Individuelle lokale felt sammenlignes med sist lagret forslag for samme profil; endret serverrevisjon/konfigurert dokument markeres som konflikt. Ingen serverfelt kan sammenlignes i v1.0.5.

## Viktig avgrensning og neste fase
ULS v1.0.5 tillater kun metadata for programklienter; LPM v1.9.1 tillater status og fjerning for systemadministrator. WSET kan ikke registrere, hente eller aktivere delte konfigurasjonsverdier. Denne utgaven implementerer derfor integrasjonsgrunnlag og lokalt forslag, ikke fungerende deling mellom PC-er. Neste fase krever en eksplisitt godkjent skrive-/lesekontrakt med feltspesifikk autorisasjon, CAS/revisjoner, server-side scoped credentials, tilbakekalling og gjennomgått sikker transport. Ikke bruk admin API fra WSET eller legg hemmeligheter i prosjekt-ZIP. Property Service forblir autoritativ for feeder.

## Verifisering
- 7/7 nye Node-tester, inkludert feltavgrensning, identitet, revisjonskonflikt, kryptert vault med simulert OS-kryptering, signert klientkontrakt og rettigheter.
- 25 bestått, 2 skip, 0 feil i samlet målrettet kjøring av fire WSET-testfiler (inkl. de 7 nye). To eksterne manifestimporttester ble hoppet over. Ikke full regresjon.
- 1/1 Chromium-arbeidsflyt med simulert IPC: status, eksplisitt online-innlogging, passordfelt fjernet, lokalt forslag, konflikt, ingen skjult polling.
- 1/1 separat live HTTP-integrasjonstest mot medfølgende ULS v1.0.5 i isolert SQLite: faktisk WSET-klient, syntetisk Ed25519-enhetsbevis, samme enhets-ID etter ny innlogging, status uten hemmeligheter og avvisning etter fjernet prosjekttildeling. Ikke produksjonsserver.
- Syntakskontroll av 6 endrede JS/CJS/MJS-programfiler, programfilinventar og testinventar bestått. Windows/Electron, OS-vault på Windows, full installasjon, bekreftelsesdialog i faktisk Electron og reell produksjonsserver ikke testet.

## Oppdatering
Lukk WSET, ta sikkerhetskopi. Pakk UPDATE over v1.0.318 eller bruk FULL SOURCE i separat mappe. Bygg Windows med eksisterende `npm run dist`-flyt og eksisterende betrodd lisensnøkkel. Ingen serveroppgradering eller reinstallasjon av Property Service. Ingen ny manifestimport nødvendig.
