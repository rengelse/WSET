# WSET Editor v1.0.81 – Independent Registers & Selective Furniture Publishing

## Innhold

- Uavhengige kunde-/virksomhetsregistre for Eiendommer og Møbelpakker, uten krav om valgt nettside eller mal. Åpne fra venstremenyen og bytt register via registervelgeren.
- Persistens per register: `Registries/<id>/project/register.json`; tilhørende bilder og manuelle boligfiler ligger under egen registerrot. `Projects/` og `website.json` for eksisterende nettsteder beholdes uten tvangsmigrering.
- UI: Samordnede Importer- og Eksporter-menyvalg, «Overfør til server» og ny bolig/ny pakke. «Nye annonser» har direkte publiseringsvalg for manuelt opprettede bruktboliger.
- Bruktboliger: `storage/imports/Existing/wset-egne-boliger.xml` + `images/` i eksisterende sikre publiseringsflyt. Leverandør-XML holdes utenfor.
- Møbelpakker: Velg én, flere eller alle publiserbare pakker før FTP/SFTP-klargjøring. Ingen overføring utføres uten brukerens bekreftelse i eksisterende Server / FTP.
- Ny privat v2-struktur: `storage/imports/Furniture/wset-furniture-catalog.json` (indeks), `storage/imports/Furniture/packages/<id>/package.json`, `images/`, `fragments/<språk>/` (kort og detaljer). Hver pakke har egen fil- og medieenhet.
- Ved delvis overføring leses og flettes serverens indeks slik at ikke-valgte pakker bevares. Slug-kollisjoner, uventede katalogendringer og usikre stier avvises. Oppdatert PHP-visning leser v1 og v2 og bevarer gamle lenker.
- Standalone register preview begrenses til trygge medie- og kartressurser, ikke en nettside uten mal.

## Viktige avgrensninger og overgang

- Allerede eksisterende kundedata som ligger i prosjektets `project/website.json` flyttes **ikke automatisk** til et register. Dette hindrer skjult datatap eller utilsiktet deling. Eksisterende nettsted fungerer videre på egne prosjektdata.
- Å knytte ett register til ett eller flere eksisterende nettsteder (og synkronisere innhold mellom dem) krever en separat, eksplisitt koblingsfunksjon; ikke inkludert i v1.0.81.
- Et nettsted med eldre møbel-PHP-runtime må oppdateres **én gang** via vanlig nettstedspublisering før den nye v2-katalogen tas i bruk på serveren. Deretter kan individuelle pakker oppdateres uten å regenerere nettstedet.
- FTP/SFTP-profiler for et nyopprettet selvstendig register er uavhengige av nettstedprosjektenes profiler; sett opp/koble til riktig server under Server / FTP ved første bruk.
- Endelig faktisk opplasting til kundens webhotell og pakket Windows/Electron-test er ikke utført. Test utenfor produksjon før første publisering av eksisterende katalog.

## Verifisering

- Full automatisert regresjonstest med Node `node --test tests/*.test.mjs`.
- Chromium: navigasjon uten nettsted, registerredigering, valg av én/alle/ingen møbelpakker, og importmeny. Ingen rapporterte klientfeil i testkjøring.
- PHP: syntaks og v1/v2-ruting kontrollert lokalt. Lokal simulert FTP-server brukt, ikke ekstern konto.
