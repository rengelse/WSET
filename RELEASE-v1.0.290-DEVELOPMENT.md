# WSET v1.0.290 – Original Workspace Restoration
## Utviklingskontrollpunkt 2 – ikke installer
Baseline v1.0.289 / visuell referanse v1.0.286. Original registerlayout og CSS beholdt. Native API v0.4.3 er ikke installert på Alwaysdata.

- Prosjektsletting med eksplisitt frakobling av medlemmer i én transaksjon, forventet kategori-/prosjektrevisjon. Boliger beholdes.
- Egen relasjon for prosjektbilder: ny tabell `ps_project_media_assets`, ikke en ny database. Slettes prosjektet, beholdes binærinnhold foreløpig. Oppryddingspolicy gjenstår.
- Original visuell editor tillater egne publiserte Used-annonser uten å gjøre dem om til utkast.
- Native partnerfeed med avgrensning til egne synlige tilgjengelige boliger; XSD-validering påkrevd ved ekte eksport. Lokal test bruker simulert validator og bildekonvertering. Privat kategoriarkiv med akseptert kilde-XML og effektivt JSON-register, ikke full distribuerbar XML med alle overstyringer eller bildekopier.
- Separat konservativ sammenligningshash. Original råhash beholdes for godkjenningsgrunnlag. Ved identisk normalisert innhold kan formataliaser/rekkefølge ignoreres, men ukjente eller manglende felt og bildeorden beholdes. `comparectl.php` leser rapport som standard; `--apply` endrer metadata, ikke publisering. Ingen køendring på Alwaysdata er utført.
- Oppgraderingskandidat fra eksakt v0.4.2-runtime med manifest og preflight; ingen MariaDB-migrering er testet lokalt. Ikke kjør --apply ennå. Runtime-tilbakerulling krever databasebackup og kontrollert restore.

Testet lokalt: 54 Node bestått, 2 hoppet over (eksterne fixtures); 29 nettleserkontroller (21 feeder/kø, 3 original register, 5 egne utkast), 62 PHP-enhetskontroller (42 parity, 12 own, 8 compare), pakkekontroll og PHP-syntaks. Nettleser- og eksportdata er simulerte. Brukerens tidligere read-preflight bekrefter registerlesing mot 1061 faktiske New-boliger; ikke skriveoperasjoner. CSS identisk.

Blokkere: live MariaDB-migrering og skrivetester (prosjekt/medier/editor/eksport), ekte Kyero XSD med bilder, komplette kategori-XML-distribusjon og spesialhandlingers gjenopptakelse, fullstendig mapping av faktisk Used/HabiHub-materiale, Windows/Electron-build. Ingen påstand om installasjonsklar release. Møbel/utleiedatabaser uendret.
