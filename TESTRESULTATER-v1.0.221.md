# Testresultater v1.0.221

Node: 64 tester, 62 bestått, 0 feil, 2 hoppet over (manglende originale prosjekt-/malfixtures). To Chromium UI-kontroller bestått med simulerte IPC-responser. En innledende portkonflikt ble fjernet ved sekvensiell kjøring. Se qa-logs/v1.0.221-*.txt.

Integrasjon mot faktisk lokal LPM v1.7.4 med syntetisk prosjekt og mal og testsignert Smart Assistant basert på modulkilde. Lokal passord/PIN uten HTTP, signert pakkeoverføring, bevaring av lokale endringer, tilbakekalling, nettverksfeil og synkroniseringspolicy kontrollert. Faktisk Electron-timer, Windows/NSIS, originale kommersielle pakker og live FTP er ikke verifisert. Chromium er ikke en full Electron-test.

Kommando (med utpakket LPM v1.7.4):

ULM_SOURCE=/path/to/lpm174 node --test --test-concurrency=1 tests/clean-license-v220.test.mjs tests/license-trust-v218.test.mjs tests/asar-license-path-v219.test.mjs tests/app-packaging-rc56.test.mjs tests/project-archive-rc43.1.test.mjs tests/project-workspace-v1.0.202.test.mjs tests/operational-dashboard-v1.0.203.test.mjs tests/property-operations-v1.0.204.test.mjs tests/module-management-v1.test.mjs tests/project-dashboard-rc48.test.mjs tests/template-in-place-v1.0.172.test.mjs
