# WSET Editor v1.0.90 – Website Analytics v1.4.0 Integration

## Omfang

WSET integrerer Website Analytics v1.4.0 – Furniture & Interior Analytics som en eksisterende, hybrid modul. Egen aktivering for `Møbler & interiør – statistikk` under nettstedets Website Analytics, rapportfane med egne KPI-er, pakkeoversikt og CSV. Eksisterende trafikk-, eiendoms-, AI- og konverteringsstatistikk beholdes.

## Møbelhendelser

| Hendelse | Betydning |
| --- | --- |
| `furniture_catalogue_view` | Besøk på katalogsiden |
| `furniture_detail_view` | Faktisk åpnet møbelpakkeside |
| `furniture_card_click` | Klikk på en pakke i karusell/katalog |
| `furniture_enquiry_click` | Klikk på tilbuds-/kontaktlenke, **ikke** bekreftet innsending |

Hendelsene kontrolleres og aggregeres av Analytics-modulen, lagres i separat daglig aggregat og rapporteres med scope `furniture`. Stabile pakkereferanser hentes fra den private publiserte katalogen, ikke vilkårlige brukerinndata. Besøk på katalogen registrerer ikke automatisk visninger av alle pakkekort.

## Integrasjon og personvern

- WSET låser modulfilene for v1.4.0 til godkjent innhold og avviser endret modulinnhold.
- Det brukes signerte, tidsavgrensede PHP-kontekster for katalog, pakker og klikk. Ingen offentlig opplisting av private katalogfiler.
- Ny samtykkeversjon `wset-analytics-consent-v5` krever et nytt valg, selv om brukeren tidligere samtykket til andre analyseområder.
- Sporingen benytter samme samtykkestyrte innsamling, deduplisering og botfiltrering som øvrig Analytics.
- Nye private møbelpakker kan overføres separat og brukes i sporingen uten at nettsiden genereres på nytt.
- Eiendoms-XML, boligpresentasjonen og de 11 nettsidemalene er uendret.

## Leveranse og oppsett

1. Oppdater WSET Editor til v1.0.90.
2. Importer `Website-Analytics-v1.4.0-Furniture-Interior-MODULE.zip` i modulbiblioteket og velg versjon 1.4.0.
3. Slå på Website Analytics og `Møbler & interiør – statistikk` på nettstedet. Møbelsiden må være aktiv.
4. Oppdater Analytics' private PHP-runtime og konfigurasjon på webhotellet, inkludert `furnitureEnabled`, og kjør installasjon/reparasjon av Analytics-databasen for den nye aggregattabellen.
5. Generer og publiser nettstedet på nytt for å få korrekt offentlig collector og nye PHP-sider. Publiser videre møbelpakker med eksisterende separate dataoverføring.
6. Test med samtykke: åpne katalog, åpne pakke, klikk fra karusell og på «Be om tilbud», og les rapporten under Website Analytics → Møbler & interiør.

## Testet

- Node-testpakke: **714 tester**, **558 bestått**, **0 feilet**, **156 hoppet over**.
- Nye integrasjonstester dekker modulimport og manipulert innhold, rapportvalidering, signerte PHP-kontekster, og faktisk PHP-rendering av publisert katalog og pakkedetalj med private data.
- PHP- og JavaScript-syntaks, samt SQLite-skjema, kontrollert.

## Ikke verifisert i dette miljøet

- Ende-til-ende live-databasekjøring gjennom PHP PDO (drivere ikke tilgjengelige i testmiljøet).
- Windows-installasjon, faktisk FTP/SFTP og hostingkjøring med samtykke og HTTPS.
- Nettleser-basert visuell akseptansetest på livevertsmiljø.

Inntil disse kontrollene er gjennomført, er dette en kildekodetestet funksjonsleveranse, ikke produksjonsgodkjenning.
