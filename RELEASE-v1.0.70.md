# WSET v1.0.70 – Furniture Import & Synchronization

Bygget på v1.0.69. Implementert filbasert XML/JSON-import, sikker HTTPS-feed-henting og ZIP-import med JSON-manifest og registrering av bilder. Import identifiserer pakker ved kilde-ID og ekstern ID, gjenbruker interne ID-er, beholder publiseringsstatus, unngår duplikater og sletter aldri manglende poster. Lokale innholdsendringer fører til konflikt i stedet for stille overskriving. DEMO er en egen pakkeegenskap, uten automatisk pakkeopprettelse i WSET.

## Teknisk
- Egen XML-parser i renderer med `DOMParser`, og avvisning av DOCTYPE/ENTITY.
- ZIP valideres mot sikker ZIP-parser fra WSET, med streng liste over tillatte filer. Bildene importeres og optimaliseres med mediebibliotekets eksisterende funksjon.
- Bilde-hash per kilde/fil gjenbruker tidligere importerte filer. Katalogendringer går gjennom eksisterende endringshistorikk.
- HTTPS-fetch: privat adresse/DNS-sperre, TLS, ingen omdirigeringer, maks 1,5 MB.
- `furniture:feed:sync` er en ny datakommando i WSETs eksisterende katalogkontrakt.

## Viktige begrensninger
- Ulike leverandørers vilkårlige XML-oppsett får ikke automatisk feltmapping. Se `FURNITURE-IMPORT-FORMAT-v1.md`.
- ZIP med bilder krever `furniture.json` som manifest.
- Ingen automatisert/tidsstyrt bakgrunnssynkronisering.
- XML-parser og visuell layout i Windows trenger faktisk Windows-akseptansetest, og HTTPS mot leverandørserver er ikke live-verifisert.
- ZIP-image-pipeline er integrert men ikke sluttprøvd med en virkelig Electron/Sharp-kjøring i Windows.
