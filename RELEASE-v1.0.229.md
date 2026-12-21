# WSET v1.0.229 – System Tray, Automatic Startup & Account Redesign

Basert på v1.0.228. Ingen endring i prosjektdata, lisensmanifest, FTP eller publiseringsrettigheter.

## Systemstatusfelt og oppstart
- Installert Windows-utgave registrerer automatisk oppstart for gjeldende Windows-bruker ved første ordinære oppstart med systemstatusfelt tilgjengelig. Den registrerte kommandoen peker på WSETs egen EXE med `--wset-login-start`. Vanlig manuell oppstart åpner vinduet. Automatisk oppstart skjuler som standard vinduet. Hvis ikonet ikke kan opprettes, vises vinduet og vanlig avslutning beholdes. Ingen Windows-tjeneste, oppstart før Windows-pålogging eller administratorrettighet kreves.
- X skjuler hovedvinduet uten å avslutte renderer eller bakgrunnsprosesser. Klikk på WSET-ikonet, dobbeltklikk eller oppstart av en ny instans henter frem eksisterende vindu. Minimer fungerer som før. Menyen ved klokken tilbyr Åpne WSET, Se etter oppdateringer, Start med Windows og Avslutt WSET. Faktisk programavslutning benytter eksisterende beskyttelse av ulagrede endringer og pågående operasjoner. Automatisk oppstart omgår ikke WSETs innlogging eller PIN.
- Programinnstillinger i brukermenyen har tre brytere: Windows-oppstart, minimert oppstart og bakgrunnskjøring ved X. Lokal lagring i appens userData, atomisk skriving, ikke i prosjektet eller lisensserveren. Endringer i Windows' oppstartsinnstillinger respekteres etter førstegangsregistrering. Programoppdateringer bruker den eksisterende oppdateringsmotoren; den er fortsatt deaktivert i denne kildekodebasen i påvente av godkjent utgivelseskanal.
- Innlogging, lisensvalidering og bakgrunnsjobber har uendret tilgangsmodell. Dersom autentisering kreves etter Windows-pålogging må brukeren åpne WSET og logge inn før lisensbeskyttede jobber kan kjøre. Windows kan ved tvungen avslutning terminere appen uten å vente på arbeid; vanlig eksplisitt avslutning håndteres av eksisterende avslutningskoordinator.

## Brukerkonto
- Ny bredere og mer kompakt dialog, med profilkort (navn/avatar), Kontoinformasjon, Lisens og tilgang og Innlogging og sikkerhet. Kontotypen vises kun i lisenskortet. Program, intern lisens-ID, aktivitet og lokale synkroniseringstidspunkt er fjernet fra dialogen, ikke fra lisensmotoren. Gyldighetsdato vises én gang. Synkroniser bruker eksisterende lisensrute. Brukeropplysninger er fortsatt skrivebeskyttet; eksisterende passord- og PIN-dialoger beholdes.
- Norsk, engelsk og spansk for nye statiske etiketter og statusfeltmeny. Ingen nye lisensrettigheter.

## Oppgradering
Bygg/installer som tidligere. Start installert WSET én gang for å registrere automatisk oppstart. License & Product Manager v1.8.1 og Universal License Server v1.0.1 beholdes. Programmanifestet er byte-identisk med v1.0.228.

Se TESTRESULTATER-v1.0.229.md for faktisk testomfang og Windows-akseptanse.
