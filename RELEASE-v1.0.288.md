# WSET v1.0.288 – Native Property Service Integration

Utviklingskandidat R4.4, baseline korrigert WSET v1.0.287. Property Service v0.4.2 på eksisterende utviklingsregister. Ingen serverfiler eller databaseendringer inngår.

## Installasjon

- UPDATE legges over eksisterende korrigert v1.0.287-kildemappe. FULL SOURCE er komplett kildepakke.
- Kjør `npm run dist`, installer og start på vanlig måte. Ingen miljøvariabler eller alternativ oppstartsmodus.
- Under Innstillinger → Eiendomsfeed New → Innkommende feeder: fyll inn HTTPS API og API-token i felles serverpanel; lagre. Prosjekt-ID oppdages ved første verifisering og bindes eksplisitt til prosjektet. Samme tilkobling brukes av Used. Token lagres lokalt kryptert med Electron safeStorage, avgrenset til konto, prosjekt-ID og rot. Ikke del tokenet i logger eller meldinger. Ingen databasepassord i WSET.
- Eksisterende serverleverandører leses direkte, inkludert RedSP. Behold tom XML-adresse dersom eksisterende adresse ikke skal endres. Lagre leverandørinnstillinger separat fra API-tilkoblingen.

## Endringer

- Property Service er standardmotor. Ingen miljøstyrt legacy-reserve. Gamle operative IPC-ruter er sperret, gamle lokale pris-/innhentingspollere erstattet med planlegging via API. Gamle kildefiler beholdes foreløpig for migrering og separat regresjon, ikke som alternativ operativ motor.
- WSETs originale CSS er uendret. Innkommende feeder, Synkronisering og Historikk gjenbruker eksisterende paneler, ikonfunksjoner, leverandørlogoer, statusrad og tre innhentingskort. New og Existing er kategoriavgrenset. Ingen manuell registerreparasjon, XML-test, FTP-registeroverføring eller manuell statuskontroll.
- Innkommende feeder kan opprette, redigere, aktivere/deaktivere, arkivere og eksplisitt gjenopprette leverandører via v0.4.2 API. Eksisterende ID og kildeomfang beholdes. Aktiveringsendring lagres med Lagre innstillinger.
- Synkronisering lagrer intervall og pris-policy per valgt leverandør. Badge/visningsperiode vises, men er deaktivert og merket som ikke støttet i v0.4.2. Automatiske spesifikasjons- og bildeoppdateringer er ikke aktivert. Arkivering beholder publiserte boliger.
- Historikk viser serverjobber. Køinnhenting bestiller jobber og leser faktisk status; bestilt jobb er ikke fullført innhenting. Serverens worker er nødvendig i alle moduser. WSET-modus bestiller forfalte jobber mens prosjektet er åpent.
- Bevarer eksisterende lisens- og prosjektkontroll. Utviklingstoken krever prosjektadministrator og relevante rettigheter; eksisterende universell lisensmanifest med brede rettigheter håndteres eksplisitt, kategoriens publiseringsrett sjekkes ved publisering. Granulære rettigheter som er gitt håndheves direkte. Full serverbasert lisens-/rolleintegrasjon gjenstår.

## Serverworker (engangsoppsett)

Hvis det ikke allerede er opprettet en egen planlagt jobb for Property Service: opprett én separat planlagt jobb på Alwaysdata, f.eks. hvert minutt, med `php /home/cbpms/app/property-service/worker.php --schedule`. Den eksisterende CLI-workeren låser kjøring og behandler én ventende jobb per kjøring; servermodus planlegger forfalte serverfeeder. Ikke endre eller fjern den gamle produksjonsjobben. Dette oppsettet kan ikke bekreftes fra WSET v0.4.2. Under manuell test kan samme worker kjøres én gang i SSH uten --schedule. Ikke nødvendig å installere ny PHP-versjon av Property Service.

## Verifikasjon

- 44 beståtte målrettede Node-tester, 2 hoppet over (eksterne ULS/License Manager-fixturer mangler), 0 feil.
- 11 beståtte Chromium-kontroller med simulerte API-svar, inkludert original settings-mount, delt API-tilkobling, lagring av leverandør, pris-policy, jobbhistorikk, register, redigering, plan og prosjektbytte. Ingen live HTTPS-test mot kundens token.
- Pakkeinventar og electron-builder-konfigurasjon bestått; testinventar komplettert med 4 tidligere uregistrerte Node-filer og 5 nettleserskript. Komplett testinventar er ikke det samme som full kjørt testpakke.
- Full Windows NSIS-bygging, safeStorage med faktisk Windows-nøkkellager, live API og lisensrettigheter må verifiseres på kundens PC. Ingen Windows-installasjonsfil levert.

## Avgrensninger

Dette er en ordinært installerbar utviklingsversjon, ikke produksjonsgodkjent WSET. Serveren forblir v0.4.2. Redusert-pris-badge, direkte provider Basic/Bearer/header-autentisering, full gammel boligeditor, prosjektredigering, binær medieopplasting fra WSET og komplett lisens-/partnerintegrasjon er ikke ferdige. R5 offentlig MAL-12-katalog/preview og full nettstedspublisering er ikke integrert; den gamle registerbaserte nettstedspubliseringsflyten er derfor fortsatt sperret for å unngå utilsiktet overskriving. FTP-innstillinger og ordinære filverktøy er beholdt. Automatisk solgtstatus er ikke aktivert. Gamle XML-filer er ikke slettet, og ingen produksjonsdata migreres av denne pakken.
