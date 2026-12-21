# WSET v1.0.352 og MAL-12 v1.0.101 – WP05 General UI Translation Integration

Bygger på de komplette verifiserte WP04-kildepakkene.

## Endringer
- Felles presentasjon bruker eksisterende prosjektregister: bunntekst, forside/hero, slideshow, tillitsstripe, landnavn, tjenesteknapper og dialoger, teamkort og profildialog, områdekarusell, områdekoblinger og navigasjon for team og omtaler.
- Kontaktfeltets klargjøring av valgte boliger og enkeltreferanse bruker samme register. Eksisterende feilmeldings- og SMTP-flyt, referansevalidering og automatisk utfylling beholdes. Manuell melding overskrives ikke.
- 62 kartlagte felt, 49 unike registernøkler, hvorav 17 nye for tekster som ikke tidligere var registrert. 187 tidligere kodebaserte eller nye kildeverdier er lagt til i de to eksisterende standardkatalogene. Ingen tidligere registerverdier er endret. Nye språk får manglende tekster gjennom eksisterende språkfunksjon.
- For eksisterende prosjekter benyttes eksisterende migrering, der prosjektverdiene vinner over standardverdier. JSON i den genererte nettsiden er fortsatt eneste oppslagskilde for klienttekst.
- De tre juridiske footer-etikettene i WP01 er reserverte; aktive juridiske lenker fortsetter å bruke sidetitlene fra prosjektet. Bakgrunnsvideo har fremdeles ingen publisert avspillingsknapp, som i WP04. Ikke aktiverte kontroller blir ikke opprettet.
- Ingen endringer i Translation Engine v1.0.1, språkkodevalidering, WSET-administrasjonens språk, CSS, PHP, layout, navigasjonsstruktur, prosjekt-/publiseringsmodell, database eller moduler.
- TRANSLATION-WP05-MAPPING.tsv er dokumentasjon, ikke en runtime-mapping. Nøkler som bare finnes i klientskriptet er tilgjengelige under felles maltekster. Delte nøkler kan påvirke flere sider.

## Oppdatering
1. Bruk WSET v1.0.352 og importer MAL-12 v1.0.101 i malbiblioteket. Lagre prosjektet før «Klargjør oppdatering» og gjennomfør ordinær forhåndsvisning og godkjenning.
2. Velg aktuelle språk under Språk og kjør «Oversett manglende». Eksisterende manuelle oversettelser beholdes.
3. Kontroller forside, bunntekst, tjenester, teamprofil, områder, omtaler og kontakt. Generer og publiser på et testmiljø før produksjon.
4. Ingen separat oversettelsesmotor brukes på den publiserte nettsiden.

## Test
Alle 9 nye tester bestod. 205 eksisterende regresjonstester har identisk resultat med WP04. Se qa-logs/wp05/WP05-TESTRESULTATER.txt for detaljer og kjente begrensninger. Windows/Electron, live oversettelsesmotor og PHP/DB må praktisk verifiseres.

## Neste steg
WP06 – Dynamic Content Localization. Deretter WP07 Preview/Publication Parity og WP08 Full Regression.
