# WSET v1.0.79 – Module-Scoped FTP Publication Preview

**Utgangspunkt:** WSET v1.0.78 FULL SOURCE.

## Implementasjon

- «Overfør til server» i Møbelpakker, Bruktboliger og Nybygg klargjør en modulavgrenset, skrivebeskyttet filoversikt direkte fra eksisterende eksportmotorer.
- Den eksisterende **Server / FTP → Filbehandler** åpnes. Lokale filer viser bare modulens publiserbare filer, ikke prosjektets `Publish/www`.
- Serverpanelet viser riktig privat målmappe `storage/imports/{Furniture|Existing|New}/` og faktisk innhold dersom den finnes og serveren er tilkoblet.
- Kontomappen hentes innledningsvis fra valgt serverprofil og kan korrigeres før start. Publiseringen kontrollerer denne på serveren.
- Ingen automatisk overføring. «Start sikker overføring» kaller eksisterende `wset:publication:start` og transaksjonssikker FTP/SFTP-motor. Manuell FTP og nettsidepublisering er uendret.
- Filinventaret er bundet til SHA-256-fingeravtrykk av eksportens filer. Endret innhold etter forhåndsvisning avvises.
- Eksisterende sikkerhetsregler for XML fra leverandører, WSET-eide boligfiler, private bilder, trygg rollback og eksplisitt fjerning videreføres.
- Valgene for å erstatte leverandør-XML og fjerne utgått WSET-XML finnes i den klargjorte visningen, og er avslått som standard.

## Verifikasjon

- Alle eksisterende automatiserte regresjonstester kjørt og bestått (se testrapport).
- Chromium-test med mockserver for Furniture, Existing og New: eksakt målmappe, kun relevante lokale filer, eksisterende eksterne filer, eksplisitt kall til eksisterende publiseringsmotor.
- Ingen faktisk FTP/SFTP-opplasting til kundens webhotell testet. Endelig fjernserververifisering må gjøres i brukerens miljø.

## Testresultat

`node --test tests/*.test.mjs`: 673 tester, 518 bestått, 0 feil, 155 hoppet over.

Chromium med mock-FTP: Møbelpakker, Bruktboliger, Nybygg. Kontrollert riktig kildeinventar, målmappe, eksisterende fjernfiler og eksplisitt start.
