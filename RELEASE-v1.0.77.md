# WSET v1.0.77 – Furniture Shell & Independent Catalogue Publication

**Dato:** 1. desember 2026  
**Kilde:** WSET v1.0.76 FULL SOURCE. Omfang: publisering, møbelruter, validering og tester; ingen endringer i øvrige nettsidemalers design.

## Beslutning

Full nettsidegenerering skal **ikke** overføre møbelpakker eller katalogdata. Nettsidens design og PHP-visningsmotor publiseres først; separate overføringer fra **Møbelpakker → Overfør møbelpakker** oppretter og oppdaterer selve katalogen.

## Endringer

- Ved full eksport tillates akkurat de møbelpakkesidene en eldre mal genererer som midlertidige byggartefakter. Før arkivering fjernes alle individuelle statiske møbelpakkesider og `assets/furniture/`-kopier. Uventede sider utenfor kjent publisert pakkeliste blokkeres fortsatt.
- `01-WWW.zip` inkluderer kun `api/furniture/image.php` og `<språk>/<møbelslug>/index.php`, `pakke.php`, samt en kompatibilitetsviderekobling i `index.html`. Det installeres også når null pakker er publisert, så første møbeloverføring krever ingen ny generering.
- `02-UTENFOR-WWW.zip` skal ikke inneholde katalog-JSON, møbelbilder eller HTML-fragmenter i `storage/imports/Furniture/`. `websitePlan` nekter eksplisitt å skrive til denne mappen. Webpublisering bevarer eksisterende møbeldata på serveren.
- Katalogleseren viser en stiltilpasset tom-tilstand før første separat overføring. En skadet/inkomplett privat katalog gir fremdeles en kontrollert feil, ikke en skjult nullstilling.
- Nettsidevalideringen håndterer møbelbilder separat, slik at en nettside kan genereres selv om møbelspesifikke bilder ennå ikke er klare. Møbeloverføring validerer egne bilder og kildefiler.
- **Møbelpakker → Overfør møbelpakker** genererer katalogdata, språkfragmenter og privat bildekopi under `storage/imports/Furniture/images/<pakke-ID>/`; `image.php` eksponerer kun bilder som er referert av publisert katalog. Separate ZIP-overføringer bruker de samme stiene.
- Manuelt opprettede boliger under `storage/imports/Existing/` og XML-importerte boliger beholdes uendret.
- WSET-versjon og publiseringsinformasjon oppdatert til v1.0.77.

## Serverplassering etter publisering

```text
<konto>/
  www/                              # eller public / public_html
    api/furniture/image.php
    no/mobler-interior/index.html   # redirect til index.php
    no/mobler-interior/index.php    # viser tom katalog før første overføring
    no/mobler-interior/pakke.php    # dynamisk pakkevisning, ?slug=...
  storage/imports/
    Existing/                       # manuell boligpublisering, uendret
    New/                            # dynamisk XML, uendret
    Furniture/                      # OPPRETTES via separat møbeloverføring
      wset-furniture-catalog.json
      images/<pakke-ID>/<bilde>.webp
      fragments/no/index.html
      fragments/no/packages/<slug>.html
```

Språk og faktisk møbelslug bestemmes av aktiv nettsidemal.

## Rekkefølge

1. Generer nettside i **Publisering**; inspiser `01-WWW.zip` og `02-UTENFOR-WWW.zip`.
2. Publiser nettstedet via WSETs FTP/SFTP eller korrekt manuell utpakking. Nettsiden fungerer uten katalogdata.
3. Bruk **Møbelpakker → Overfør møbelpakker** for separat serverpublisering av katalog + bilder. Ved manuell overføring: **Eksporter overførings-ZIP** og plasser `storage/` utenfor webroten.
4. Endringer, avpubliseringer og nye pakker håndteres videre av separat overføring. Ny full nettsideeksport er ikke nødvendig for kataloginnholdet.

## Verifisering

- **666 tester** i tilgjengelig kildekodemiljø: 511 bestått, 0 feilet, 155 hoppet over. Tester for tom første publisering, fjernede statiske pakkesider, sikker routing, forbud mot private Furniture-data i websitePlan, og separat PHP-serving av faktisk katalog.
- PHP 8.4 CLI-ruter er kjørbart testet lokalt. Ingen live FTP/SFTP-overføring mot kundens webhotell eller komplett Astro-bygg fra kundens konkrete nettsidemal er kjørt her. Dette må verifiseres før produksjonssetting.

## Tidligere eksport og gamle pakkeadresser

Nye eksportarkiver inkluderer ikke statiske `/no/mobler-interior/<slug>/index.html`. På en server med gamle statiske pakker kan slike filer fortsatt ligge igjen etter deploy siden WSETs standardpublisering ikke sletter ukjente filer. Bekreft eierskap og rydd eventuelle eldre, foreldede møbelpakkesider separat. Ny katalog lenker direkte til `pakke.php?slug=...`.
