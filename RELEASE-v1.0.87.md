# WSET v1.0.87 – Generering, resultatvisning og møbelmeny

- Automatisk lagring før manuell nettsidegenerering, uten ekstra lagrebekreftelse.
- Sikkerhetsgodkjenning kreves fortsatt før ukjent lokal byggkode kjøres, men gjenbrukes for uendret kode per prosjekt og WSET-økt. Ny/forandret prosjektkode krever ny godkjenning.
- Eksportresultatet viser en kompakt oversikt og tekniske advarsler i et sammenleggbart område; språkvarsler grupperes per språk.
- Separate MAL-01–MAL-11-kildepakker retter navigasjon som skjulte aktivert møbelside ved tom møbelkatalog. WSET endrer ikke eiendomsimport og boligvisning.

## Verifisering

Kjør `npm test` og `python3 tests/publish-workspace-v1-browser.py` dersom Chromium finnes. Astro 7 krever Node >=22.23.4. Faktisk Windows-bygg og webhotellet er ikke verifisert her.
