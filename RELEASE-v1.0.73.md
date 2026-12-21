# WSET v1.0.73 – Structured Media Storage & Entity Folders

**Grunnlag:** WSET v1.0.72. Denne utgivelsen endrer WSET/Designer og nettstedsgenerering, ikke malenes kildekode.

## Beslutning og avgrensning

- **Egne, manuelt opprettede boliger** får fysisk eiermappe under `project/media/properties/<wset-UUID>/`.
- **Møbelpakker** får fysisk eiermappe under `project/media/furniture/<pakke-ID>/`.
- **XML-boliger fra eksterne leverandører** forblir dynamiske: ingen lokale XML-boligmapper opprettes og ingen feedbilder kopieres av denne funksjonen.
- Hver mappe opprettes med `images/`, `floorplans/`, `documents/`, `videos/` og `thumbnails/`. Møbelpakker får også `products/`, der produkter kan plasseres under rom-ID.
- WSET bruker **stabile interne ID-er**, ikke navn, i de fysiske mappene.

## Medier i Designer

- **Medier** viser separate kategorier for egne boliger og møbelpakker med navn og referanse.
- Bilder som tilhører manuelt opprettede boliger, vises med en sikker lokal forhåndsvisningsadresse. De legges til og endres i boligredigeringen.
- Fra kategorien for en møbelpakke kan nye bilder importeres med pakkeidentitet. Originalen lagres i pakkens private `images/originals/`, mens eksisterende `/assets/...`-referanser og optimaliserte bildevarianter opprettholdes for malene.
- **Organiser mapper** kopierer tidligere medier til eiermapper uten å slette eller flytte gamle filer.
- For egne boliger kan et bilde skifte rolle fra foto til plantegning: WSET beholder tilgang og lager nødvendig kopi i `floorplans/` ved lagring.

## Publisering og eksport

- Publiserte møbelpakker fra aktive leverandører kan få filer under `assets/furniture/<pakke-ID>/images/` og `assets/furniture/<pakke-ID>/products/<rom-ID>/` i **01-WWW.zip**.
- Eksportmotoren justerer referanser i genererte publiseringsfiler når en fil kan omorganiseres trygt. Hvis en bildefil brukes på andre sider eller av flere møbelpakker, beholdes den gamle kompatible URL-en. Den strukturerte kopien legges også til, men WSET sletter ikke delte/ukjente filreferanser.
- **Egne boliger** bruker fortsatt den etablerte og fungerende PHP/eiendomsimport-ruten: `storage/imports/Existing/images/<bolig-ID>/` i den private overføringen. De nye lokale eiermappene er kilde for dette innholdet; de skal ikke lekke som private originale filer inn i 01-WWW.zip.
- **XML-boliger fra eksterne kilder** beholder eksisterende feed- og mediereferanser, uten endring.
- Både manuell eksport og direkte FTP/SFTP-publisering bygger på **samme kontrollerte ZIP-arkiv og filmanifest**, etter at entity-organiseringen er utført. Ingen egne eksportregler per mal eller leverandør.
- Det gjøres **ingen automatisk fjerning** av eldre kildefiler eller filer på webhotellet i denne versjonen. Det beskytter tidligere publiserte sider og lenker.

## Kompatibilitet og eksisterende prosjekter

- Mapper opprettes ved prosjektlagring, «Lagre som» og ved eksplisitt «Organiser mapper» under Medier.
- Eksisterende `project/website.json`, XML-feeder, bildereferanser, angrehistorikk og nettsidemalens design beholdes.
- Originale bilder og private filstier kopieres bare når eier kan identifiseres sikkert. Filer uten sikker eier blir i eksisterende felles mediaområde.
- Oppdateringen legger **ikke** til dokument-/videoredigerere for bolig eller møbelpakke; mapper for slike filer er klargjort for videre funksjonalitet.

## Teststatus

- Automatisk testkjøring: **488 bestått, 0 feilet, 155 hoppet over** (643 totalt).
- Ekstra kontroller: eier-ID og mappeopprettelse, ikke-destruktiv migrering, omskifting til plantegning, eierskapsbasert eksportomorganisering, delte bildeadresser, utkastfilter, produktbilder per rom, hashes og publiseringsmanifest.
- Ikke verifisert her: faktisk Electron/Windows-UI, fullt Astro-bygg av alle elleve malene, og levende FTP/SFTP-publisering mot webhotell. Gjennomfør disse akseptansene før produksjonsutrulling.

## Oppgradering

1. Ta sikkerhetskopi av WSET-program og nettstedprosjekter.
2. Bruk `FULL-SOURCE.zip` som komplett kildegrunnlag, eller legg `SOURCE-PATCH.zip` over **akkurat v1.0.72**.
3. Installer programavhengighetene og bygg WSET på vanlig måte; dette er kildekode, **ikke en Windows-installer**.
4. Åpne et eksisterende prosjekt, gå til **Medier → Organiser mapper**, kontroller endringer og lagre.
5. Generer begge publiserings-ZIP-ene, test forhåndsvisning og publiser på testmiljø før produksjon.
