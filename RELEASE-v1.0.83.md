# WSET v1.0.83 – Structured Import Storage Architecture

## Ny privat mappekontrakt

Privat publiseringslagring er nå organisert under `storage/imports/`:

```text
storage/imports/
├── Property/
│   ├── New/
│   └── Existing/
│       ├── wset-egne-boliger.xml  (ved overføring av egne boliger)
│       └── images/
└── Interior/
    └── Furniture/
        ├── wset-furniture-catalog.json  (ved separat møbelpublisering)
        └── packages/
            └── <pakke-ID>/
                ├── package.json
                ├── images/
                └── fragments/<språk>/
```

## Eksport og overføring

- `02-UTENFOR-WWW.zip`: Private katalogmapper opprettes automatisk, også om det ikke er publiserte boliger eller møbelpakker. Eksporten normaliserer mappeplasseringene fra tilknyttede nettsidemaler.
- `01-WWW.zip`: PHP-ruter for boliger og møbelpakker bruker den nye lagringsstrukturen. Ingen private katalogfiler eller mediebilder legges inn i offentlig webrot.
- `Publish/` og prosjektets publiseringsbackup inneholder tilsvarende struktur, med separat `www/` og `storage/`.
- **Egne boligkilder** publiseres under `Property/New/` eller `Property/Existing/`. XML-generert feed for egne bruktboliger ligger direkte i `Existing/`; tilhørende bilder ligger i `images/<bolig-ID>/`.
- **Møbelpakker** publiseres selektivt under `Interior/Furniture/` med katalogindeks, egen ID-mappe per pakke, metadata og bilder. Uvalgte pakker beholdes i indeksen.
- Nettsidepublisering leverer kun visningskode og tomme grunnmapper for møbler. Publiserte møbeldata overskrives ikke av en regenerering.
- Redigerbar prosjekteksport (`wset-editable-project`) beholder `project/website.json` samt originale lokale kilder og medier. Ingen lokal XML-feed dupliseres per XML-importert eiendom.

## Overgang fra tidligere oppsett

- Ingen automatisk flytting, overskriving eller sletting av eksisterende private servermapper.
- Den oppdaterte PHP-leseren søker i både `storage/imports/Property/{New,Existing}` og eldre `storage/imports/{New,Existing}`, med nye filer som prioritet ved samme kildeidentitet.
- Møbelvisningen kan lese tidligere `storage/imports/Furniture/` og den nye `Interior/Furniture/`. Ved første selektive publisering til nytt sted flettes gammel indeks inn, uten å slette øvrige pakker.
- **Rekkefølge ved oppgradering:** Generer og publiser nettsiden med v1.0.83 først (oppdater PHP-leserne). Overfør deretter valgte boliger og møbelpakker. Kontroller nettsiden før eventuell manuell opprydding i de gamle mappene.
- XML fra eksterne leverandører beholder dynamisk feed-struktur; ingen nedlasting og lokal kopiering til per-bolig-mapper.

## Kvalitetskontroller

Test dekker ZIP-stier og avvisning av gamle opplastingsmål, XML/bildereferanser, selektiv katalogfletting, bakoverkompatible PHP-ruter, ZIP-/Publish-arkiver, pakkemanifest og øvrig WSET-regresjon. FTP/SFTP-overføring mot faktisk webhotell er ikke gjennomført her.
