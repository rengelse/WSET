# Testresultater v1.0.220

Kjøring med Node 22.16.0 i Linux, SQLite og lokal faktisk License Manager v1.6.3. Målrettet utvalg på 61 Node-tester: 59 bestått, 1 feilet, 1 hoppet over. Feiltesten `No embedded listing fallback: property preview with no XML contains no sample cards` stoppet fordi original MAL-12 v1.0.56 ikke var tilgjengelig som testfixture. Den hoppede testen krevde en faktisk malpakke. Ingen av de øvrige testene feilet. Den gamle v207-testen mot innebygget tilgangsserver er erstattet med ny integrasjonstest mot ULM 1.6.3; de to øvrige v207-testene beholdes.

- Integrasjonstest med ekte server, simulert OS-nøkkellager, testsignert modul basert på Smart Assistant-kilden og syntetisk gyldig mal-ZIP med renderer v2: førstegangsaktivering, lokal passord/PIN (null HTTP ved ordinær innlogging), pakkeinstallasjon, tilbakekalling og bevaring av lokalt prosjektinnhold.
- To Chromium-tester med kontrollert/mock Electron IPC: alle ni originale hovedsider synlige, full tilgang aktivert med åpnet prosjekt, begrenset tilgang låser editor/FTP/publisering; modulfanen skjult uten moduler. Ikke en faktisk Electron-/Windows-test.
- `verifySourceInventory`: bestått.
- Byteidentiske filer mot v1.0.204: prosjektlagring, prosjektarkiv, malbytte, nettstedsgenerator, server-manager og folder-template-library. 117/117 filer i module-sdk byteidentiske.

Ikke fullstendig regresjonssuite, faktisk NSIS-bygg, Windows-nøkkellagring eller live FTP/publisering. Testet pakkeimport er ikke full akseptansetest av alle faktiske moduler/maler.
