# WSET v1.0.353 / MAL-12 v1.0.102 – WP06 Dynamic Content Localization

Forholdet mellom språkregister (faste grensesnittstekster) og innholdsregister (lagrede titler, beskrivelser, høydepunkter, husregler og møbelprodukttekster) beholdes. Ingen ekstra oversettelsesmotor. Ingen omskriving av lagrede oversettelser.

## Korrigert
- Valgt språk for boligannonser: et manuelt lagret navn brukes også dersom beskrivelsen på samme språk ikke finnes. Det eksisterende engelske/standardspråklige oppslaget for manglende boligbeskrivelse beholdes.
- WSETs forsideprojeksjon og native detaljvisning velger samme lagrede tittel/beskrivelse. Hvis ingen lagret tittel finnes, kan det eksisterende språkregisterets boligtype brukes i den genererte tittelen. Referanser, søkeverdier og boligtypekoder endres ikke.
- Bevarer allerede lagrede språkmerkede høydepunkter og ruter for gyldige konfigurerte språk i WSET/MAL. Oversettelsesmotorens aksepterte språkliste er urørt.
- Møbel-/utleievisning og møbelforespørsel velger første ikke-tomme lagrede tekst etter valgt språk, standardspråk, engelsk og tilgjengelig verdi. Manuelle verdier vinner; redigeringsfeltene fortsetter å vise det eksakte feltet som kan oversettes.
- MALs eksisterende PHP-visning prioriterer lagret tittel i aktivt språk når den er levert fra Property Service. Originale innholdsfelt og koder forblir uendret.
- Ingen endring i CSS, layout, databaser, motor, innholdslagring eller serverlivssyklus.

## Avgrensning: Property Service
Den eksisterende Property Service v0.4.12 velger og begrenser selv hvilke språkfelt MAL mottar fra offentlig projeksjon. I tilfeller der den valgte språkversjonen bare har tittel, eller språket ikke finnes i den eksisterende beskrivelseslisten, kan tjenesten utelate et lagret felt. Dette kan ikke korrigeres på nettsiden uten at feltet faktisk leveres. Den versjonerte Property Service-livssyklusen (inkludert oppgraderingsarkiver og kontrollsummer) er derfor ikke endret. Det krever en separat, korrekt versjonert serveroppgradering med PHP-/databasetester. Ingen snarvei eller separat datakilde introdusert. Dette funnet må med før endelig sluttgodkjenning.

## Verifisering
8 kjørbare nye tester bestått, 1 PHP-test hoppet over. 65 målrettede regresjonstester har identisk utfall med WP05. Full sluttkontroll utsettes som avtalt til de øvrige nettsideendringene er ferdige. Se qa-logs/wp06/WP06-TESTRESULTATER.txt.

## Oppdatering
Importer MAL-12 v1.0.102 i WSET v1.0.353, lagre prosjektet før klargjøring og gjennomfør vanlig forhåndsvisning. Endringene bruker innhold som allerede er lagret og oversatt. Ikke bytt ut Property Service eller database som del av denne oppdateringen.
