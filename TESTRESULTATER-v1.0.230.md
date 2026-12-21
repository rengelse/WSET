# Testresultater v1.0.230

- 41/41 beståtte Node-tester, 0 feil, 0 utelatte i det valgte settet.
- Nye tester: 32 kombinasjoner av innholds-/kontakt-/feed-rettigheter, 16 kombinasjoner per modul (8 moduler), modulstatusbevaring, migrering av arbeidsområde, manifestimport og kontotyper i begge eksisterende lisensprogrammer.
- Regresjonssett: FTP/publisering v225–227, arbeidsområde v202, desktop/brukerkonto v229, autentisering v220/v222. Eldre tester som forutsatte automatisk endring av modulaktivering er tilpasset den nye kontrakten.
- Chromium med mock IPC: ansatt med boligtilgang, synlige låste innstillinger inkludert Analytics og Smart Assistant, tilgangsoppdatering og tilbakekalling. Ingen sidefeil. Ikke et fullstendig end-to-end-testmiljø.
- Electron-builder-konfigurasjon og kildekode-inventar kontrollert. Windows-installasjonsfil ikke bygget i dette miljøet.
- Ikke testet: faktisk publisering, serverbasert Analytics, XML-cron, FTP eller samtidige brukere på produksjonsserver; hele historiske testpakken er ikke kjørt. 

Kjør de nye rettighetstestene: `npm run test:granular-permissions`. Sett `ULS_SOURCE` og `ULM_SOURCE` til utpakkede kildekodemapper for å aktivere begge integrasjonstestene. Chromium-test: `python tests/granular-permissions-v230-browser.py` med Playwright/Chromium installert.
