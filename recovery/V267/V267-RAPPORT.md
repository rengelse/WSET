# WSET v1.0.267 – Unified Property Feed Architecture

Testkandidat fra v1.0.266 FULL SOURCE. F30–F39 videreført i permanent register; D14. WP04 avventer praktisk verifisering. Ingen PHP- eller MAL-endring.

## Implementasjon
- property-manager.js: tre ordinære hovedfaner: Publiserte eiendommer, Eiendomsfeed New og Eiendomsfeed Used. Begge feedfaner deler eksisterende queue renderer, IPC og behandlingsmotor. Kategorispesifikk projeksjon av én serverkø, tellinger, kildefilter, boligtypefilter og valg. Kategorifeltet i filterlinjen fjernet, da fanen bestemmer kategori. Tab-bytte fjerner seleksjon, valgt detalj og søk/filtre. Ekstra kontroll i batchbehandling avviser krysskategori. Global status/feil og serverkontroller beholdt; ingen ny autoritativ lokal cache. Oversikt fortsatt aggregert; ved åpning fra Oversikt vises New først, Used dersom kun Used har treff for valgt status. Publisert register viser begge kategorier som før.
- Opprett egen boligannonse er tilgjengelig fra Used; editor returnerer til Used. Eksisterende redigering fra publisert register beholdes. Eksisterende utkast og egne annonser ikke migrert eller endret.
- app.js: navn i innstillinger samkjørt. Tre innhentingsvalg gjenbruker eksisterende funksjoner. Leverandørprofiler og kategori-bindinger beholdt.
- Eksisterende XML-parsere, serverintegrasjon og PHP-transaksjonsmotor uendret. Kyero v3, RedSP v3 Extended og RedSP v4 testet med eksisterende 16/16/15 boliger. Used er syntetisk kopiert testpayload med new_build=0, ingen rekategorisering i programmet. En uendret New-feed konfigurert for Used gir ingen Used-rader. Faktisk Mediaelx MLS/XML-M-format er ikke verifisert. Ingen tilgangsstrenger eller nye live feeds inkludert.

## Verifisering
- 6 nye Node-tester bestått, inkludert alle 3 formater i begge kategorier med faktisk parser, kø og godkjennings-/publiseringsforespørsel mot simulert transport. Korrekt kategori i forespørsel og autorisasjon. 24 målrettede tester bestått (inkl. v266 og RC5; før ekstra publiseringsassertions, som er kjørt separat og i full testpakke).
- 2 Chromium-tester bestått: eksisterende v266 (16 rader) og ny v267 (4 New + 3 Used); faner, tellinger, valg, publiserings-/godkjenningsforespørsler, editoråpning og tilbakeknapp med simulert IPC/editor. Ingen reell publisering.
- Full Node-testkjøring av v267: 1613 tester, 1235 bestått, 112 feilet, 266 hoppet over. Se regression-delta.txt for sammenligning av feilnavn med tidligere v266-logg. Ingen eksisterende tester endret. Node 22.16.0 under deklarert minimum. Windows/Electron og faktisk webhotell ikke testet. Ingen endelig lukking av F30–F39 eller tidligere funn.
- 39 forbedringspunkter, 58 pipelines, 147 akseptansescenarier. Nye prioriteringer er foreslåtte; eksisterende registerstatus beholdt.

## Praktisk testing
UPDATE over v1.0.266 eller FULL i separat arbeidsmappe. Test eksisterende New først, så Used med representativ testfeed på isolert prosjekt/server. Kontroller at tellinger er kategorispesifikke, avkrysning ikke følger med mellom fanene, godkjenning/publisering bruker korrekt registerkategori, og egen annonse kun opprettes som bruktbolig. Ikke publiser nybygg som bruktbolig. WSET v267 krever ingen ny mal/PHP-patch; eventuelle tidligere serverkontrakter må fortsatt være kompatible. Ikke endre serverens register eller eksisterende XML-filer ved installasjon.
