# WSET v1.0.251 – New & Resale Property Management

- Eiendommer har tre faner: Publiserte eiendommer (samlet serverregister), Brukte boliger (Existing-filter) og Eiendomsfeed (tidligere Importkø). Samme register, samme transaksjonsmotor.
- Opprett boligannonse åpner eksisterende boligeditor. Utkast finnes via statusfilteret Utkast; kildefilter inkluderer Egne annonser. Tidligere annonser og ID-er beholdes. Nybygg eller bruktbolig velges ved opprettelse; kategorien låses når annonsen klargjøres for å beskytte publisert identitet.
- Leverandørprofiler grupperes som Nye boliger (RedSP/HabiHub), Brukte boliger (MediaElx MLS). Nye kilder får kategorivalg. Eksisterende lagret kategoritilknytning beholdes, inkludert eldre kilder med begge kategorier. Ingen automatisk migrering av publiserte boliger.
- Egne nybygg skrives til New/wset-egne-boliger.xml, egne bruktboliger fortsatt til Existing/wset-egne-boliger.xml. Felles privat bildelager Existing/images. Journal schema 2 støtter begge kategorier; gamle schema 1-journaler støttes. Partnerfeed inkluderer egne annonser i begge kategorier.
- Opprettede egne nybygg krever MAL-12 v1.0.80 eller kompatibel PHP-motor før publisering. WSET kontrollerer runtime før overføring. Ingen direkte XML-overskriving av leverandørdata. Ikke slett gamle serverregistre. Vanlig nettstedspublisering ekskluderer eiendomsdata.
- MAL-12 v1.0.80 endrer cbpm-sync-lib.php og cbpm-repository.php, samt malens JS-boligmodell. PHP-patchen kan installeres via FTP etter sikkerhetskopiering. Oppdater prosjektets mal til v1.0.80 for å unngå tilbakerulling ved senere nettstedspublisering.

## Verifikasjon
- 111 målrettede Node-tester: 110 bestått, 0 feilet, 1 hoppet over. Inkluderer separat XML og bilder, deling av serverregister, to-kategori journal, simulert SFTP/PHP-transaksjon, sperre mot gammel PHP, regresjoner for automatisk pris, produksjonseksport og eksisterende publisering.
- Tre Chromium-kontroller med faktisk register-/innstillingsrenderer og simulert IPC: ny fanestruktur og kilder, kategori og utkast, gruppering av leverandørprofiler, tom kø.
- Utvidet testsett: 153 totalt, 114 bestått, 9 feilet på manglende native testfixture, 30 hoppet over. Samme ni feil gjenskapt uendret i v1.0.250. Full Windows/nativ test, produksjonsbygg, ekte MediaElx MLS-feed og komplett PHP-transaksjon på webhotell er ikke verifisert. Lokal PHP mangler DOM/XMLReader; begge endrede PHP-filer består syntakskontroll.
- Filinventar og Electron Builder-konfigurasjon kontrollert. Ingen endring av lisensmanifest eller moduler.
