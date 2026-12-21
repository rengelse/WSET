# WSET v1.0.89 – Analytics Renderer Integration Reliability

## Feilretting

- Rettet eksportfeilen `Eiendomsrendereren er ikke godkjent for Analytics` ved å erstatte foreldede, hardkodede SHA-256-kontrollsummer av *genererte* PHP/JS-renderere med strukturell kontroll av unike integrasjonspunkter.
- Kilden til PHP/JS er fortsatt WSETs verifiserte nettsidemal og publiseringsløp. Analytics-modulens filer og den valgte modulversjonen har fortsatt uendrede kontrollsummer/integritetskrav. Dobbel instrumentering og ukjente renderere avvises.
- Ingen endringer i PHP-skjema, statistikkdata, eiendommenes XML-kilder eller nettstedsmalenes design.

## Tester

- `npm test`: 554 bestått, 0 feilet, 156 hoppet over (totalt 710).
- Ny regresjonstest med MAL-01 v1.5.7: PHP-renderer og live-søk instrumenteres uten hash-avvisning.
- Integrasjonstest med faktisk vedlagte Website Analytics v1.3.0: modulimport, valg, integrering av eiendoms- og konverteringsanalyse lykkes.
- Ikke verifisert: komplett Astro/Windows-bygg eller faktisk webhotellspublisering.

## Neste separate funksjonsutvidelse

- Møbelstatistikk er **ikke inkludert i denne feilrettingen**. Website Analytics v1.3.0 har ikke egen hendelses-/rapportkontrakt for møbelpakker. Den krever en egen moduloppdatering med samtykke, per-pakke hendelser, rapportvalidering og WSET-visning. Ikke simuler møbelklikk som eiendomshendelser.
