# WSET v1.0.67 – Furniture Packages Catalog Foundation

## Leveranse

En leverandøruavhengig katalog for møbel- og interiørpakker integrert i WSET, med eget administrasjonsområde **Møbelpakker**. Dette er første del av en todelt leveranse. Publiserte nettsidevisninger i Coastal Air utvikles separat i **Coastal Air v1.2.0**. Denne WSET-versjonen endrer **ikke** automatisk sidene i de eksisterende malene.

### Funksjoner

- Prosjektbasert katalog i `project/website.json` (`furnitureCatalog`, skjema versjon 1), uten separat database eller leverandørlås.
- Leverandører: navn, kontaktinformasjon, hjemmeside, logo fra mediebibliotek, beskrivelse og status.
- Møbelpakker: tittel, slug, kategori, beskrivelse, prisvisning (fast / fra / på forespørsel), EUR-pris, avgifter, levering, montering og prisdato.
- Innhold per rom: møbler og antall; høydepunkter; tilvalg; leveringsbeskrivelse; FAQ; målgruppe/boligtype og antall soverom.
- Bilder fra det eksisterende WSET-mediebiblioteket, inkludert hovedbilde og galleri.
- Rådgiver kobles til WSETs eksisterende ansattregister ved ID; boligkoblinger lagres med boligreferanse.
- Leverandør- og pakkeliste med søk, filtre, status, oversiktskort og valgt-pakke-panel.
- Opprett, rediger, kopier, arkiver, slett, importer og eksporter katalogposter. Import legger pakker inn som **utkast** og erstatter ikke eksisterende poster.
- Flerspråklige tekstfelt lagrer endringer per språk uten å slette andre oversettelser.
- Katalogen følger WSETs vanlige redigeringskommandoer, angre/gjør om og prosjektlagring.

### Publiseringskontrakt

Bare pakker med status `published` og aktiv leverandør er inkludert i det sanitiserte datasettet (`publishedFurnitureCatalog`). Intern leverandør-e-post og telefon fjernes fra den offentlige katalogprojeksjonen. Å registrere eller merke en pakke som «Publisert» i WSET v1.0.67 **lager ikke** en offentlig nettside eller katalogside. Denne koblingen opprettes i nettstedmalens egen implementering senere.

## Bruk

1. Åpne et eksisterende WSET-prosjekt, og velg **Møbelpakker** i venstremenyen.
2. Velg **Leverandører → Ny leverandør**. Registrer minst leverandørnavn, og lagre.
3. Velg **Ny pakke** og fyll inn navn, leverandør, kategori, priser og rominnhold.
4. Velg hovedbilde og galleribilder fra **Medier**. Hovedbilde er nødvendig før publisering.
5. Lagre pakken som utkast. Kontroller innhold og oversettelser.
6. Velg **Publiser** når den er klar; pakker kan arkiveres eller settes tilbake til utkast.
7. Lagre WSET-prosjektet som vanlig. Innholdet blir tilgjengelig for senere malintegrasjon.

JSON-importen aksepterer WSETs eget katalogformat med `version: 1`, `suppliers` og `packages`, **ikke** leverandørenes PDF-kataloger eller Excel-filer. Leverandørdokumentet fra Decovarte er brukt som funksjonell referanse, og **ingen** leverandørbilder, navn eller priser er forhåndsimportert.

## Verifikasjon

- `node --test tests/*.test.mjs`: **609 tester totalt, 454 bestått, 155 hoppet over, 0 feilet** (1. desember 2026).
- Syntakskontroll av ny UI-JavaScript og katalogmodellen bestått.
- Kildeinventar mot WSETs pakkemanifest kontrollert.
- Prosjektsmoke: Coastal Air v1.1.8 importert, leverandør og pakke opprettet gjennom WSETs redigeringskommandoer, lagret, åpnet på nytt og validert. Offline-forhåndsvisningen ble generert, og eksisterende nettstedinnhold beholdt.
- Grafisk Chromium-test var utilgjengelig i dette testmiljøet. Visuell funksjonstest i Windows WSET er derfor **ikke** sluttgodkjent.

## Begrensninger og neste fase

- Offentlig møbelpakkeoversikt, pakkedetaljer, pakkefilter og boligdetalj-integrasjon kommer i **Coastal Air v1.2.0**; v1.0.67 er WSET-datamodell og administrasjon.
- Kobling til bolig lagrer en referanse; dynamisk oppslag, relevansvurdering og visning på nettsiden gjenstår.
- Det er ingen automatisk PDF-import, leverandør-API, lager-/pris-synk eller kjøps-/betalingssystem.
- Innholdsforhåndsvisning i WSET viser lagrede katalogdata, ikke en ferdig offentlig nettsideside.
- Denne ZIP-en er kildekode, **ikke** en Windows-installer.

## Utvikleroppsett

Windows og Node.js >= 22.23.4:

```powershell
npm install
npm run designer
```

For Windows-installer, etter testing av GUI og avhengigheter:

```powershell
npm run dist
```

`SOURCE-PATCH.zip` inneholder bare endret kildekode og dokumentasjon fra 1.0.66; det er **ikke** en WSET prosjekt-/malimport-ZIP. Ta sikkerhetskopi og flett filene inn i full kildekode før bygging.
