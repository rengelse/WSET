# WSET v1.0.269 – Property Settings UI & Startup Optimization

Basis: original FULL v1.0.268. MAL og PHP uendret. F01–F47 og 58 pipeline-ID-er er bevart; F48–F50, D16 og 7 akseptansescenarier lagt til (162 totalt).

## Endringer
- Fjernet automatisk propertyRegisterRepair fra startServerIntegration/renderAll og innstillingsmontering. Eksplisitt reparasjon beholdes. Lesetilkobling ved behov uten automatisk repair.
- Manuell kilde ikke valgt av lokal planlegger. Vanlig lagring av eksisterende kilde utløser ikke leverandørprobe ved eldre formatkapabilitet. Endret URL valideres fortsatt eksplisitt. Oppdater kø og Synkroniser nå henter på brukerens initiativ; åpning og fanebytte leser eksisterende data. Overgang fra aktiv cron krever fortsatt bekreftelse før konkurrerende automatikk.
- Innkommende feeder: godkjent trepaneloppsett, skjult URL, eksplisitt autorisert vis/skjul fra kryptert lager. Ingen Boligkategori. Lokale filer fjernet fra UI, ikke disk.
- Synkronisering: fire godkjente paneler, ingen redundant leverandørvelger eller fast regel-infokort. Beskyttelsesregler beholdt. Planlagt kjøring har intervall. Kontroller og operasjoner gjenbrukes.
- Historikk: separat tilkoblingslogg, lokalt opptil 1000 hendelser, uten rå feilmeldinger, URL eller tilgangsdata. Bekreftede serverhendelser kan vises når server er tilkoblet; gamle hendelser med ukjent trigger får nøytral type og ukjent varighet vises som strek. Ingen migrering av boligendringer inn i tilkoblingsloggen. Filter og paginering.

## Verifisering
- Node: 5/5 nye tester bestått (new-tests.log). Faktisk oppstartsfunksjon kjørt isolert; manuell planlegger og lagring; kryptert URL-lesing; samtidig loggføring og serverhistorikk.
- Chromium: fire testskript bestått (settings, feed, notifications, unified). Faktiske rendererfunksjoner med simulert IPC. Ingen reell publisering.
- Relatert regresjonsutvalg: 74/76 bestått; begge feil gjenskapt på v268 (69/71 bestått). Innledende målrettet utvalg 57/58; samme feil gjenskapt i v268 (14/15 i v265-kontrakttest). Utvalgene overlapper og summeres ikke. Etter siste mindre endringer er nye Node- og settings-browser-tester gjentatt.
- Syntakskontroll av endrede JS/CJS/MJS bestått. Ikke full testkjøring i denne leveransen. Historiske avvik ikke lukket.

## Begrensninger
Node 22.16.0 er under deklarert minimum 22.23.4. Windows/Electron, reell oppstartstid, server-cron, FTP/PHP/publisering og faktiske leverandørfeeder ikke verifisert. Ingen serverendringer utført. Gamle serverinnstillinger kan fortsatt drive cron frem til overgangen bekreftes. Den godkjente UI-layouten er implementert i eksisterende CSS og komponenter, ikke pixelidentisk med genererte illustrasjoner. Registrerte resultater er delverifisering, ikke produksjonsgodkjenning.

## Praktisk akseptanse
Velg Manuell via feed, lagre, lukk WSET helt og start på nytt. Vent over planleggingsintervallet for kontroll av bakgrunnstimer. Ingen register-repair eller leverandørinnhenting ved oppstart. Åpne Eiendommer og bytt New/Used: bare lesing. Oppdater kø: riktig kategori hentes. Kontroller URL-visning og alle tre faner; påse at vanlig redigering fungerer under forfalt automatikk.
