# WSET v1.0.76 – Private Furniture Publication & Export Alignment

**Datert:** 1. desember 2026  
**Grunnlag:** WSET v1.0.75 FULL SOURCE (bevarer øvrige moduler og eiendomsfunksjoner).

## Endringer

- Eksportkontrollen behandler `furniture` som en datadrevet katalog, og sammenligner ikke katalogens `<main>` med seksjonene til en vanlig innholdsside. Øvrige sider har fortsatt eksisterende kontroll av seksjoner og tekstkoblinger. Løser eksportstoppet `Design: eksportmotorens seksjoner avviker på furniture/no`.
- **Full nettsideeksport** legger den publiserte møbelkatalogen under `storage/imports/Furniture/wset-furniture-catalog.json`, og bilder under `storage/imports/Furniture/images/<pakke-ID>/`. Ferdig rendret katalog og pakkedetaljer ligger i `storage/imports/Furniture/fragments/<språk>/`.
- Under webroten leverer `api/furniture/image.php`, `<språk>/<møbelslug>/index.php` og `pakke.php` bare publisert innhold fra den private mappen. Den gamle katalogadressen `index.html` viderekobler til PHP, så standard prioritering av `index.html` på webhotell skygger ikke for ny katalog.
- Bilder vises fra privat lagring via autorisert leserute. Ingen nye kopier av møbelbilder legges under `assets/furniture/`. Bilder som også brukes av andre sider/boliger, beholdes på sin opprinnelige offentlige adresse for å unngå ødelagte referanser.
- **Møbelpakker → Overfør møbelpakker** bruker eksisterende serverprofil og transaksjons-/overføringskø. Bare private Furniture-data overføres. Møbelpakker kan dermed endres uten å regenerere hele nettstedet, etter første v1.0.76-publisering av webroten.
- **Møbelpakker → Eksporter overførings-ZIP** lager en ZIP for separat opplasting. Den inneholder samme private Furniture-filer som en full nettstedseksport, samt overføringsinstruksjoner som ikke skal lastes opp.
- Møbelbilder overføres først, deretter HTML-fragmenter og til sist katalog JSON. PHP-bilderuten kontrollerer pakken mot gjeldende publisert katalog og filen mot pakkens bildeliste. Utgåtte pakker er dermed ikke lesbare via PHP selv om gamle filer fortsatt ligger på serveren.
- `storage/imports/Existing/` for manuelt registrerte boliger og dynamisk `storage/imports/New/` / XML-kilder beholdes som før. Ingen XML-kilde skrives om.
- Oppdatert WSET-appens versjonsnummer, synlige statuslinje og installasjonens fil-inventar.

## Fysisk struktur på serveren

```text
<konto>/
  storage/imports/
    Furniture/
      wset-furniture-catalog.json
      images/<pakke-ID>/<fil>.webp
      fragments/no/index.html
      fragments/no/packages/<slug>.html
    Existing/                         [uendret eksisterende funksjon]
    New/                              [uendret XML-motor]
  www/ (eller public / public_html)
    api/furniture/image.php
    no/mobler-interior/index.html     [viderekobling]
    no/mobler-interior/index.php
    no/mobler-interior/pakke.php
```

Mappenavnet `mobler-interior` er et eksempel: faktisk slug hentes fra aktiv nettsidemal. Språkmappe følger aktiverte språk. **Møbelkatalogens private JSON og bilder må ligge utenfor webroten.**

## Bruk og oppgraderingsrekkefølge

1. Åpne WSET v1.0.76 med eksisterende prosjekt.
2. Velg **Publisering → Generer nettside** for å opprette oppdatert full ZIP-pakke (`01-WWW.zip`, `02-UTENFOR-WWW.zip`) og feilsjekke eksporten.
3. Overfør begge pakkene via den vanlige direktepubliseringen i WSET, eller plasser ZIP-innholdene nøyaktig i riktig webrot/kontomappe ved manuell installasjon. Ikke legg private `storage/` under webroten.
4. Ved senere endringer: bruk **Møbelpakker → Overfør møbelpakker** for FTP/SFTP eller **Eksporter overførings-ZIP** for separat manuell opplasting. Katalog og detaljvisning oppdateres uten full nettsidegenerering.
5. Webhotellet må støtte PHP 8+ for møbelvisning (samme serverplattform som eksisterende PHP-baserte boligfunksjoner). Serverbrukeren må ha lesetilgang til `storage/imports/Furniture/`.

**Merk:** v1.0.76 sletter ikke vilkårlige filer på serveren ved separat møbeloverføring. Utgåtte filer kan fortsatt oppta plass, men PHP tillater bare filer referert av aktiv publisert katalog. Tidligere manuelt opplastede offentlige filer må håndteres separat etter eierskapskontroll.

## Verifisering

- 660 tester kjørt i tilgjengelig kildekodemiljø: **505 bestått, 0 feilet, 155 hoppet over** (testmiljø/fixtures mangler for noen integrasjonstester). Siste endring i PHP-ruten er kontrollert på nytt i de målrettede testene.
- Nye tester for felles/dupliserte bilder, privat katalog, samsvar mellom full og separat eksport, sikker stiavgrensning, avpublisering, PHP-syntaks og faktisk lokal PHP-serving av private bilder, katalog og pakkedetaljer.
- Ikke testet mot brukerens faktiske webhotell eller en bestemt WSET-nettsidemal med full ekstern byggkjede i dette miljøet. Før produksjonsbruk bør full eksport fra prosjektet og live FTP/SFTP-verifisering kontrolleres.
