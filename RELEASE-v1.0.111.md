# WSET v1.0.111 – Currency Core Decoupling

## Implementert
- Fast innstillingskategori Valuta og prisvisning er fjernet. Funksjoner inneholder Kontaktskjema; installerte moduler presenteres fortsatt dynamisk.
- Fjernet hostens lokale valutamotor, ECB-kall, kurscache, PHP-endepunkt, scripts/CSS, spesialruter, redigeringskommando, validering, malskiftegruppe og publiseringstrinn. De nøytrale prisattributtene og ordinære originalpriser er beholdt. Eksisterende ukjente felt i gamle testprosjekter er inerte; ingen migrering av prosjektdata.
- Generell signert preview-datakanal for deklarerte offentlige HTTPS JSON/XML-kilder. Samme eksisterende tillits-/versjonsgodkjenning, med visning av kildeadresser. Begrenset, pinnet offentlig IPv4-oppslag, TLS, ingen redirects, tids- og størrelsesgrenser, ingen prosjektdata. Ingen PHP-kjøring lokalt. Se UNIVERSAL-PREVIEW-DATA-v1.0.111.md.
- Currency & Pricing 1.0.1 leveres separat (samme signeringsutgiver som 1.0.0) med modulstyrt ECB XML-parsing i preview. Ingen modul-ID eller valutakilder i produksjonskoden til WSET. Bruk 1.0.1 med WSET 1.0.111. 1.0.0 mangler preview-datakanalen.
- FTP/SFTP, ZIP-motor, publiseringstransaksjon, prisdatamodeller og eksterne malpakker er ikke endret.

## Verifisert
Node: 729 tester totalt, 573 bestått, 0 feilet, 156 hoppet over. Seks nye tester inkluderer frikobling uten modul, generisk signert datakontrakt, URL/IP-validering, cache og grenser, faktisk HTTP-rute og tillit, faktisk import/publiseringsintegrasjon av separat 1.0.1-pakke samt PHP CLI-endepunkt med gyldig/utløpt testcache. Ni tester for den fjernede motoren ble avviklet (seks besto og tre ble hoppet over i v1.0.110); nye tester erstatter relevant funksjonalitet.
Chromium: innstillingsnavigasjon og øvrig innstillingsregresjon med simulert IPC, samt faktisk modul-JS på WSET-renderert HTML, med bro til lokal testserver. Automatisk/manuelt valg, dynamisk USD-pris, original/omregnet visning, utdaterte/utilgjengelige kurser, deaktivert modul og bevart originalpris er testet. Direkte browser-navigasjon til loopback er blokkert av testmiljøets policy; HTTP-ruten er separat testet i Node. PHP CLI er testet med kontrollerte kurser, ikke liveleverandør.

## Gjenstår
- Direkte ECB HTTPS-forsøk i testmiljøet returnerte ikke data. Live ECB, faktisk webhotell, full Windows/Electron og reell serverpublisering må kontrolleres.
- MAL-01–11 mangler i kildegrunnlaget. Eksterne malers PHP, kart og dynamiske kort må eksponere Universal Price Contract. Inntil da kan priser uten markering ikke omregnes. Ingen ny malspesifikk patching er innført i kjernen.
- Normal ny generering/publisering kreves for å fjerne gammel valutavisning fra tidligere publisert nettsted. Eksisterende eierskapsmanifest styrer eventuell sletting av tidligere WSET-eide filer; ingen automatisk fjerning av ukjente serverfiler eller cachemapper.
- Node i testmiljø: v22.16.0; deklarert minimum: v22.23.4.

## Installere
Full source anbefales; bruk en ren kildekodemappe, ikke overskriv arbeidsområdet eller brukerprosjekter. Ved patch, følg PATCH-INSTRUKSJON-v1.0.111.txt (tre gamle filer må slettes). Importer Currency-Pricing-v1.0.1-MODULE.zip, velg versjonen globalt, godkjenn signert preview/PHP, aktiver per nettsted og generer/publiser på nytt. Uten modul er prisvisningen ordinær.
