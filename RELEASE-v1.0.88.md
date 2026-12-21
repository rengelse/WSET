# WSET v1.0.88 – Dynamisk møbelkarusell og bildepålitelighet

## Endringer

- **En dynamisk møbelkatalog:** horisontal karusell med 3 kort på PC, 2 på nettbrett og 1 på mobil. Piler, naturlig sveiping og kategorifilter, uten at eksisterende kortdesign eller detaljsider erstattes.
- **Private data beholdes private:** selektiv FTP/SFTP-overføring av møbelpakker oppdaterer samme PHP-katalog uten ny nettsidegenerering. Ingen statisk duplikatkatalog eller offentlig medielagring introduseres.
- **PHP:** bygger karusellen fra de publiserte private pakkefragmentene; korrekt, lokalisert antall også med 10+ pakker.
- **Toppbilde:** mapping av offentlig `assets/images/` i WSET-generert PHP; kontrollert alternativ dersom bilde mangler, uten ødelagt bildeikon.
- **Designer:** forhåndsvisningen har samme karusell som eksporten.
- **Alle 11 maler:** oppdaterte `src/lib/furniture-pages.mjs`, `public/furniture-packages.css` og `public/furniture-packages.js` uten endringer i øvrige sider, eiendoms-XML eller godkjent design.

## Test og begrensning

- Automatiserte WSET-tester og alle 11 malers tester kjøres som del av leveransen.
- PHP/CLI-integrasjon: tom katalog og ny publisering med 13 møbelpakker, norske/engelske antallsangivelser, private bildeendepunkter.
- Chromium: responsiv layout, piler, filtrering, antall og horisontal rulling i 1300/820/375 px.
- Faktisk installasjon på Windows, full Astro-byggekjede og eksternt webhotell/FTP må kontrolleres i brukerens miljø før produksjonsgodkjenning.

## Distribusjon

Importer oppdaterte mal-ZIP-er i WSET v1.0.88 og opprett/generer nytt nettsted med en oppdatert mal. På et testnettsted fra tidligere malversjon må kildefilene for malen også oppdateres – eksisterende lokale prosjektkopier byttes ikke automatisk. Overfør pakker separat fra WSETs Møbelpakker-side.
