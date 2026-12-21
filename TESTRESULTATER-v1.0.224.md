# Testresultater v1.0.224

- WSET: 17 bestått, 0 feil, 1 hoppet over (valgfri >1 GiB stresstest). Inkludert versjonsvalidering, statusprosjektering, arkivintegritet, avbrytelse, eksport/import og eksisterende lisensintegrasjon mot ULS v1.0.1.
- ULS v1.0.1: serverens metadatatest bestått (1/1). Ny faktisk syntetisk WSET-eksport med prosjektversjon 2.4.7 ble lest og publisert av serverens ordinære import-API; malversjon 8.0.0 forble uendret.
- WSET Chromium: full og begrenset lisens bestått. Faktisk renderer, simulert Electron IPC. Versjonsdialog, riktig IPC-argument, eksportfremdrift, avbrytelse og statuspanel.
- LPM v1.8.1: faktisk Chromium-renderer mot separat lokal ULS v1.0.1, syntetisk WSET-eksport 2.4.7. Filvelger, navn, malversjon, prosjektversjon, automatisk ID, identisk SHA-256, automatisk release, duplikatkontroll, ugyldig ZIP, drag/drop og ny versjon med samme ID bestått.
- Ikke utført: full WSET-testsuite, fysisk Windows-/Electron-installasjon, reelt kundeprosjekt og stresstest >1 GiB. Testene bruker syntetiske data, ikke kundens produksjonsdata.

Logger i qa-logs/v1.0.224-*.log. For å gjenta integrasjonstesten: sett ULM_SOURCE til utpakket ULS-kilde, WSET_TEST_EXPORT_FIXTURE til en midlertidig ZIP-sti, kjør portable-project-v223.test.mjs. Deretter sett LPM_SOURCE til utpakket LPM-kilde, ULS_ENTRY til uls.mjs og WSET_PROJECT_ZIP til den genererte ZIP-en, kjør tests/lpm-project-import-v224-browser.py.
