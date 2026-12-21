# WSET v1.0.354 / MAL-12 v1.0.103 – WP07 Preview & Publication Parity

Baseline: verifiserte komplette WP06-pakker WSET v1.0.353 / MAL-12 v1.0.102. Arbeidspakken er avgrenset til samsvar mellom forhåndsvisning og publisert presentasjon. Ingen ny oversetter, språkpakke, database, API, layout, CSS eller manuell tekstendring.

## Påviste avvik og korrigering
1. WSETs native renderer migrerte eldre språkdata, men forhåndsvisningens innebygde JSON-opplysninger til klientskript leste den umigrerte modellen. Forhåndsvisningen benytter nå den eksisterende ikke-destruktive migreringen som WSETs generator også benytter.
2. MALs eiendomsforhåndsvisning og PHP-staging anvendte rå prosjektdata i deler av presentasjonen, mens Astro og eksportens språkfiler anvendte migrerte data. Eiendomsforhåndsvisningen normaliserer modellen med den eksisterende migreringen. PHP-staging bruker samme prosjektinnlesing som Astro. Dermed har katalogkropp, dokumentramme, innebygde klientmeldinger og de genererte locale-filene samme eksisterende språkgrunnlag.
3. Strukturert eksport hadde en egen liste på 11 språk som blokkerte gyldige konfigurerte locale-koder som en-GB. Eksporten bruker nå eksisterende locale-validering og prosjektets aktive språk. Ugyldige koder, duplikater og manglende aktivt standardspråk avvises. Ingen endring i Translation Engines tillatte språk eller Property Services leverandørspråk.

## Uendret kontrakt
- Språkdata lagres og korrigeres i WSET gjennom det etablerte språkregisteret. Publisering leser disse dataene; ingen oversettelse etter publisering.
- Manuelt lagrede verdier beholdes, inkludert eksplisitt tomme UI-verdier; ingen nye oversettelser oppfinnes. Eksisterende oppslag for manglende nøkler og innholdsfelt beholdes. Ingen endring i de medfølgende UI-katalogfilene.
- Eksporterte locale-filer inneholder fortsatt det enkelte språkets registrerte verdier; PHP leser standardspråk + valgt språk i samme rekkefølge som dokumentets innebygde meldinger. Ingen endring i dette filformatet.
- Redigeringsmarkører, preview-bridge, sperrer for innsending og andre tilsiktede forskjeller mellom redigeringsvisning og nettsted beholdes. Publisering inkluderer kun eksisterende publiserbart innhold.
- WP06s kjente Property Service v0.4.12-avgrensning består: tjenestens offentlige projeksjon kan utelate tittel på valgt språk når beskrivelsen mangler eller språket ikke finnes i tjenestens eksisterende leverandørliste. Ingen endring i service eller serverpakker.

## Verifisering
Tre nye tester feilet på WP06 (to MAL, én WSET), én sikkerhetskontroll besto. Alle fire består på WP07. Testene bruker faktisk native MAL-renderer i WSET-testmiljø, faktisk statisk dokumentrendering, PHP-shell-staging og strukturert eksport; PHP-shellene inspiseres som generert kildekode. WSET-testen bruker testmiljøets Node VM, ikke produksjonens QuickJS. MapLibre-staging bruker bare testfilplassholdere for kopiering, ikke kartkjøring. 133 målrettede eksisterende regresjonstester har identisk utfall per test mellom WP06 og WP07 (111 bestått, 19 hoppet over, 3 tidligere feil). To av de tre tidligere feilene krever PHP som ikke er installert; den tredje er en eksisterende statisk assertion mot gammel funksjonssignatur. Full Astro-bygging, produksjons-Electron/QuickJS, PHP-kjøring og live publisering er ikke verifisert her. Full sluttkontroll/WP08 utsettes som avtalt til øvrige nettsideendringer er ferdige.

## Oppdatering
Installer WSET v1.0.354, importer MAL-12 v1.0.103 i malbiblioteket, lagre prosjektet før klargjøring, gjennomfør vanlig maloppdatering. Generer/publiser nettstedet med den eksisterende arbeidsflyten. Ikke bytt Property Service, oversettelsesmotoren eller databasen.
