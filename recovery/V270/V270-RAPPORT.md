# WSET v1.0.270 – Settings Simplification & UI Corrections

Basis: original FULL v1.0.269. MAL-12 v1.0.90 og PHP uendret. F01–F50 og 58 pipeline-ID-er bevart; F51–F53, D17 og seks akseptansescenarier lagt til. Totalt 53 forbedringspunkter og 168 akseptansescenarier.

## Endringer
- Synkronisering beholder fire godkjente paneler. Separat Overfør til server, Koble til, Installer/oppdater kilde og Hent serverens importkø fjernes fra ordinær visning. Lagre og Synkroniser nå bruker eksisterende backend. Serverdiagnose kun ved servervalg. Pause/gjenoppta beholdes når relevant. Overfør til server også fjernet fra Innkommende feeder for å unngå redundant arbeidsflyt. Tidligere IPC-operasjoner beholdes for kompatibilitet.
- Lokal lagring forsøker eksisterende servertilkobling når den er tilgjengelig, uten klargjøringstvang. Ved manglende bekreftelse beholdes lokal innstilling; nødvendig serveraktivering kan kreve eksplisitt innhenting/lagring og godkjenning. Servermodus krever fortsatt serverstøtte.
- Registervedlikehold samlet i lukket Feilsøking når registeret ikke er bekreftet. Reparasjon er fortsatt eksplisitt; ingen automatisk oppstartsreparasjon.
- Historikk har 36 px filterhøyde, kompakt rad, første/siste side og resultatmarkering. Registerverifisering og PHP-status/diagnose registreres fra faktiske handlere med målt varighet og resultat. Felles registerhendelser vises for begge boligkategorier, kildespesifikke hendelser filtreres per kategori. Ingen rå feil/hemmeligheter eller boligdata. Eksisterende manglende historikk rekonstrueres ikke. Avbrutte/skippe­de operasjoner logges ikke som vellykket. Servermål vises når tilgjengelig i trygt format, ellers generisk mål.
- Manuell innhenting, oppstart, New/Used, publiseringsvalg og varslingssenter retestet. Ingen nye boligregler.

## Testresultater
- 4/4 nye Node-tester (new-270.log), 62/63 relaterte Node-tester (related-270.log), én eksisterende F28-feil reprodusert i v269 (baseline-269.log, 14/15). Utvalg overlapper ikke de fire nye testene. De tidligere testkontraktene er uendret.
- Fem Chromium-skript bestått: settings-v270, smart-feed-v268, unified-v267, notification-v268, workflow-v266. Faktisk renderer med simulert IPC. Filterhøyde målt ved 1280 og 1600 px viewport; skjermbilde med testdata i history-270.png.
- Full Node-testkjøring: 1629 tester, 1247 bestått, 116 feilet, 0 avbrutt, 266 hoppet over. Full v269-baseline er ikke kjørt; nye avvik i hele pakken kan derfor ikke fastslås.
- Syntakskontroll av endret JS/CJS/MJS bestått.

## Begrensninger
Node 22.16.0 under programmets minstekrav. Faktisk Windows/Electron og webhotell, cron og full leverandørfeed er ikke verifisert. Gamle serverhendelser uten målbar varighet vises uten oppdiktede verdier. Å lese historikk starter ikke ny leverandørinnhenting. Feilsøking vises også ved uverifisert/cached status, ikke bare eksplisitt feil. Ingen endelige forbedringspunkter lukkes.
