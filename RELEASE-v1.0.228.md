# WSET v1.0.228 – Topbar & User Menu Refinement

Bygger på komplett v1.0.227. Topbaren er forenklet i henhold til godkjent bilde 2: serverstatus og tannhjul er fjernet, og et eget kompakt grensesnittspråkvalg med flagg og nedtrekkspil er plassert mellom Lagre og brukerprofilen. Språkvelgeren bruker eksisterende native select og lokal lagring (Norsk, English, Español), uavhengig av prosjektets språk og lisensrettighet. Serverstatus vises fortsatt under Server / FTP og Publisering.

Brukermenyen har seks grupperte valg med ikoner: Brukerinfo, Synkroniser lisens, Programoppdateringer, Arbeidsområde, Bytt bruker, Logg ut. De eksisterende oppdaterings- og arbeidsområdedialogene åpnes fra menyen uten nye IPC-ruter. Menyen lukkes før dialogene åpner; fokus returneres til brukerknappen. Brukernavn, kontotype og lisensstatus beholdes. Det eksisterende separate varselet om en tilgjengelig programoppdatering er beholdt. Ingen bakgrunnsnedtoning ved åpen brukermeny.

Under test av brukerbytte fra Publisering ble en eksisterende feil oppdaget: det gamle publiseringspanelet kunne bli rendret etter at prosjektet var fjernet fra sesjonen. Ved utlogging/brukerbytte nullstilles nå område og arbeidsområdesammendrag før tom visning rendres. Dette er en avgrenset feilretting i brukermenyens eksisterende sesjonsflyt.

## Oppgradering

Oppdater WSET fra v1.0.227 med eksisterende installasjons-/byggeprosess. Behold arbeidsområdet. Programmanifestet er byte-identisk med v1.0.227. Ingen ny manifestimport eller endring i License & Product Manager v1.8.1 eller Universal License Server v1.0.1 er nødvendig.

Mørkeblå sidemeny, publiseringsside, FTP-rettigheter, PIN, øvrige lisensrettigheter, nettstedets innhold og automatiske synkronisering er uendret. Se TESTRESULTATER-v1.0.228.md for testavgrensning.
