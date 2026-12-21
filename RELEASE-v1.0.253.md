# WSET v1.0.253 – Visual Property Listing Editor & Multilingual Publishing

## Endringer
- Lokal visuell boligeditor under Brukte boliger, med galleri, bildeadministrasjon, pris, fakta, fasiliteter, beskrivelse, plantegninger, beliggenhet og merking. Eksisterende kladder og bildehåndtering beholdes. Ingen nye egne nybygg.
- Redigering skjer i et felles WSET-oppsett inspirert av godkjent MAL-12-layout. Forhåndsvisning lagrer kladden lokalt ved behov og bruker den aktive, godkjente malens renderer via en tokenbeskyttet loopback-rute. Ingen oppslag mot serverregisteret for denne ruten. Frittstående registre uten mal bruker en enkel lokal visning.
- Språk fra prosjektets aktive språk. Originalspråk kan velges; tittel, beskrivelse og høydepunkter kan oversettes med eksisterende lokal oversettelsesmotor. Manuelle oversettelser beholdes; utdaterte språkversjoner må kontrolleres eller oversettes på nytt. Felles pris, bilder, fakta og bolig-ID. Originalspråk kan ikke byttes når høydepunkter mangler på nytt originalspråk.
- «Publiser bolig» klargjør den valgte annonsen, validerer språk og åpner ordinær serveroverføring med kun denne annonsen. Eksisterende transaksjonsmotor, konfliktkontroll og registerbeskyttelse beholdes. Ingen direkte redigering på webhotellet fra editoren.
- Intern XML-utvidelse for flerspråklige høydepunkter. Offisiell Kyero-partnereksport utelater egne utvidelser (tittel og høydepunktsfelt), slik at XSD-formatet beholdes. MAL-12 v1.0.82 eller kompatibel PHP-motor kreves for utvidede høydepunkter; kontroll før overføring.
- Kontaktpersonen hentes fortsatt fra nettstedets konfigurasjon. Individuell kontaktperson per bolig, flerspråklige bildetekster og separate SEO-felter er ikke implementert. SEO beholdes som eksisterende avledning av boligdata. Lokal redigeringslayout er ikke automatisk avledet fra enhver mal; forhåndsvisning benytter aktiv renderer.

## Installasjon
Bygg med `npm run dist`. Installer MAL-12 v1.0.82, oppdater prosjektet, generer og synkroniser nettstedet, eller oppdater de to PHP-filene separat for produksjonsstøtte. Bruk mal v1.0.82 i prosjektet for å bevare endringene ved senere publisering. Ingen endringer i programmanifest eller lisensserver. Ta sikkerhetskopi av serverfilene først.

## Verifisering
Målrettet kjøring: 76 bestått, 0 feil, 3 hoppet over (native bildekonvertering og to eksterne lisensserverfixtures). To Chromium-tester med faktisk WSET-renderer og simulert IPC bestått. Den nye native testfixture bruker faktisk MAL-12-renderer i test-VM, ikke produksjonens QuickJS. En separat eldre regresjonstest om ukjent/utleiekategori feiler identisk i v1.0.252 og v1.0.253; den er ikke korrigert i denne utgivelsen. Full Windows/Electron-kjøring, faktisk lokal oversettelsesmotor med språkmodeller, bildekonvertering og produksjonspublisering gjenstår. Ingen testdata i prosjektet eller i produksjonsfeed.
