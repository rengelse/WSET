# WSET Furniture Import v1 — XML, JSON, HTTPS og ZIP

## Formål

Et uavhengig importformat for møbel- og interiørpakker, uten avhengighet til nettsidemal eller leverandør. Bruk **Møbelpakker → Importer XML / JSON**, **Importer URL** eller **Importer ZIP + bilder**.

## Prinsipp for synkronisering

- Identitet er `sourceId + ekstern leverandør-ID / pakke-ID`. Behold samme kilde-ID for senere import.
- Nye pakker importeres normalt som **utkast**. Eksplisitte `isDemo=true`, `status=published` og gyldig hovedbilde kan opprettes som synlig DEMO. Manuelt endret publiseringsstatus beholdes ved senere import.
- Oppdatering av samme eksterne ID overskriver bare uendrede, opprinnelig importerte pakker. Manuelt endret pakke gir konfliktfeil, ingen stilltiende overskriving.
- Poster som ikke finnes i neste feed, slettes **ikke**.
- Leverandører gjenkjennes på kilde/ekstern ID og eksisterende navn.

## XML-fil

Rot: `<furnitureCatalog version="1">`. Under `<suppliers>` brukes `<supplier id="...">` med `<name>` og eventuelt `<website>`. Under `<packages>` brukes `<package id="...">`, med `<supplierId>`, `<slug>`, `<category>`, `<title>`, `<summary>`, `<description>`, `<isDemo>`, `<status>`, `<price kind="from|fixed|request" amount="..."/>`, `<media>`, `<rooms>`, `<options>`, `<delivery>`, `<faq>`, `<linkedProperties>`. Flerspråklig innhold: `<title><text lang="no">...</text><text lang="en">...</text></title>`.

Et kort eksempel ligger i `examples/furniture-import-example.xml`.

## JSON-fil

Samme datamodell som WSETs `furnitureCatalog`: `{"version":1,"suppliers":[...],"packages":[...]}`. Det kreves stabil `id`, `supplierId`, `slug` og språkobjekt for `title`.

## Produktlinjer og produktmedier (v1.0.71)

Hvert rom har en `items`-liste. Eksisterende felt `label` (språkobjekt) og `quantity` (antall) er fortsatt obligatorisk for redigerte produktlinjer. Nye, valgfrie felt:

- `description`: språkobjekt, eksempelvis `{ "no": "Sofa i lyst stoff" }`.
- `image`: bilde fra mediebiblioteket, eksempelvis `/assets/sofa.webp`.
- `unitPrice`: valgfri enhetspris i EUR. Brukes **ikke** til å beregne eller endre den totale pakkeprisen.
- `id`: stabil produkt-ID. Eksisterende ID-er beholdes ved manuell redigering og importoppdatering.

Ved XML-import kan `<item id="item-sofa" quantity="1" unitPrice="790"><label>...</label><description>...</description><image>/assets/sofa.webp</image></item>` benyttes. Rom kan også ha `id`-attributt. Uten egne rom-/produkt-ID-er forsøker WSET å bevare de eksisterende ID-ene basert på den opprinnelige rekkefølgen.

Produktbilder kan også ligge i `images/` i ZIP-arkivet og blir da registrert i WSETs mediebibliotek sammen med pakkens hovedbilde og galleri.

## ZIP med bilder

```
furniture.json
images/living.jpg
images/bedroom.png
```

`furniture.json` kan ha en egen `sourceId`, og `media.cover` / `media.gallery` kan referere til `images/living.jpg`. Bilder kontrolleres, optimaliseres og registreres i prosjektets WSET-mediebibliotek. Identiske bilder fra samme kilde gjenbrukes ved senere import. Filnavn er strengt begrenset; uventet ZIP-innhold avvises.

ZIP v1 krever **JSON-manifest**, ikke XML-manifest. Løse XML-filer og URL-feeder støttes uten ZIP. ZIP maks 80 MB. Bilder må være JPG, PNG, WebP eller AVIF.

## HTTPS

URL-import støtter kun offentlig HTTPS uten omdirigering. Filstørrelse maks 1,5 MB, med blokkering av private nettverksadresser. URL-en må levere WSET-formatet XML eller JSON. Automatisk tidsstyrt oppdatering er **ikke** implementert; oppdatering startes manuelt.

## Viktige grenser

- **Ingen automatisk leverandørspesifikk feltmapping** fra vilkårlig XML/Kyero. Dette er et publisert fellesformat. Kilder med annen struktur må konverteres før import.
- Vanlig XML/JSON-import kan referere til **allerede registrerte** `/assets/...`-bilder. Bruk ZIP for selvstendig overføring av nye bilder.
- Eksisterende prosjekter og de 11 malene beholder eget innhold. Import endrer ikke malenes kildekode.
- Ingen automatisk endelig Windows-/nettstedspublisering er verifisert i denne leveransen.
