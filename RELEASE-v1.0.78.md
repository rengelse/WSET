# WSET v1.0.78 – Furniture Server Transfer Action Alignment

**Dato:** 1. desember 2026
**Utgangspunkt:** WSET v1.0.77 FULL SOURCE.

## Endring

- Møbelpakker har nå samme synlige handlingsnavn som Eiendommer: **Overfør til server**.
- Knappen bruker eksisterende `publishFurniture → openPublication('Furniture') → publicationStart`-flyt, ikke Server / FTP-filbehandleren eller en ny overføringsmotor.
- Eksisterende publiseringsdialog viser eksplisitt «Overfør møbelpakker til server».
- Backend krever eksisterende tilkoblet profil, forbereder bare publiserte pakker, validerer filnavn og overfører katalog + bilder til privat `storage/imports/Furniture/`, uten ny full nettsidegenerering.
- Eksisterende funksjoner for ZIP-/JSON-eksport, eiendommer, XML-feeder og full nettsidepublisering forblir uendret.

## Verifikasjon

- Kontroll av knappekobling mellom Møbelpakker, publiseringsdialogen og eksisterende IPC/FTP-motor.
- Regresjonstester for uendrede eksportgrenser (`storage/imports/Furniture/` / `storage/imports/Existing/`).
- Ingen live test mot webhotellet gjennomført.
