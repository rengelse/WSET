# WSET v1.0.80 – Browsable Scoped FTP Folders

**Utgangspunkt:** WSET v1.0.79 FULL SOURCE.

## Rettelse

- Flat forhåndsvisning i **Server / FTP → Filbehandler** er erstattet med navngitte mapper og filer; relative stier fremstår ikke som filnavn.
- Gjelder både **Møbelpakker** (`Furniture`), **Bruktboliger** (`Existing`) og **Nybygg** (`New`).
- Venstre panel viser klargjorte filer som en skrivebeskyttet virtuell mappestruktur. Dobbeltklikk, opp, tilbake og frem fungerer innenfor klargjort rot.
- Høyre panel viser og navigerer i faktiske servermapper under samme private målrot, hvis serveren er tilkoblet og mappen finnes.
- Filvisningen er isolert fra overføringsmanifestet. **Start sikker overføring** publiserer hele, uendrede inventaret gjennom eksisterende verifiserte FTP/SFTP-motor; undermappevisning velger ikke bort filer.
- Ingen endringer i nettsidegenerering, eksport til ZIP, fysisk lagring av medier, XML-feeder, serverprofiler eller vanlig FTP-filbehandler.
- Lesbare serverbaner og kildebaner vises samtidig; eksisterende målmappe og kontoinnstillinger beholdes.

## Verifikasjon

- `node --check designer/ui/server-workspace.js`.
- `node --test tests/module-ftp-preview-v1.0.79.test.mjs tests/module-ftp-folders-v1.0.80.test.mjs`.
- Chromium med simulert SFTP-tilkobling: åpning av undermapper i begge paneler, opp, tilbake og frem, og uendrede kildebaner.
- `node --test tests/*.test.mjs`: 676 tester, 521 bestått, 0 feil, 155 hoppet over.
- Ingen faktisk overføring til brukerens webhotell utført.
