# Testresultater v1.0.223

- Åtte distinkte nye arkivtester bestått (stor test kjørt separat). Inkluderer avbrutt eksport, ugyldig arkiv, størrelse og filtrering, stor mediefil, import/eksport og liten pakke mot uendret ULS-validator.
- Stor syntetisk prosjektpakke: 1 111 518 929 byte ZIP, eksport og import, SHA-256-verifisering av medieinnhold, maks RSS for Node-testprosessen 112 MiB. Ikke en måling av komplett Electron-prosess eller et kommersielt nettsted.
- Regresjon: 47 bestått, 18 hoppet over, 1 feil på grunn av manglende original MAL-12 v1.0.56-fixture. Samme test feiler på uendret v1.0.222. Feilen er ikke regnet som bestått.
- Chromium: full og begrenset rettighet bestått; faktisk renderer med simulert Electron IPC (knapp, lås, fremdrift og avbrytelse). Ikke fysisk Windows-/Electron-testing.
- Lisensintegrasjon mot Universal License Server v1.0.0 bestått i regresjonstesten.

Logger: `qa-logs/v1.0.223-*.log`.

Gjenstår: reelt kundeprosjekt, Windows-installasjon og komplett Electron-kjøring. Stor serverdistribusjon er utenfor denne versjonen.
