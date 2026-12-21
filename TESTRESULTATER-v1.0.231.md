# Testresultater v1.0.231

- Node syntax check: designer/main.cjs OK.
- verifySourceInventory: OK.
- 37/37 målrettede tester bestått (innlogging, individuelle rettigheter, modulstatus, prosjekttildeling, manifestimport, FTP, publisering, desktop og brukerkonto). Innlogging er testet med den faktiske finishLocal-funksjonen i en simulert main-prosess; ikke full Electron på Windows.
- Tilleggskjøring av 21 eldre tester: 18 bestått, 2 feilet, 1 utelatt. Identiske feil ved kontrollkjøring på uendret v1.0.230: port 8790 opptatt og eldre prosjektimporttest avvist med Ugyldig prosjekt-ID. Ingen av disse testene er endret i denne oppdateringen.
- Manifestet og de øvrige tilgangsmodulene er uendret fra v1.0.230.
- Windows-produksjonsinnlogging og full installasjonsbygging er ikke verifisert her.
