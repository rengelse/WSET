# WSET v1.0.234 – Universal Property Feed Engine

**Testkandidat** – lokal motor verifisert, full PHP-/produksjonskjede ikke godkjent ennå. Bruk sammen med MAL-12 Mediterranean Essence v1.0.72.

- Kyero V3, RedSP V3 og RedSP V4 oppdages fra XML-headeren, ikke navn, URL eller leverandørmal. RedSP bruker strukturell validering og forretningsregler; Kyero beholder den offisielle XSD-kontrollen i produksjonsflyten.
- Originalt innkommende XML-snapshot beholdes privat, også ukjente felter. Ved formatbytte tas kopi av forrige snapshot. Kjente V4-felter normaliseres, med bakoverkompatible Kyero-aliaser for godkjent publiserings-XML. Ukjente og private felter publiseres ikke automatisk.
- Prosjektreferanser lagres med leverandøravgrenset prosjektnøkkel; individuelle ID-er beholdes. Prosjektgruppering i arbeidsflate og på nettsiden følger i senere versjoner. Ingen automatisk gruppering på navn/adresse.
- Eksisterende manuell bolig-/godkjenningsflyt, brukerrettigheter, kilde-ID-er og publiseringseierskap er beholdt. Eldre leverandørdato skal ikke automatisk overskrive en nyere godkjent pris. Automatisk synkronisering er fortsatt prisorientert; full endringsbehandling for alle nye felter er ikke ferdigstilt.
- Nye eller ukjente publiseringsrestriksjoner blokkerer ny godkjenning og automatisk prisoppdatering. Tolkning av RedSP-restriksjonskoder må bekreftes med leverandør. Eksisterende godkjenninger trekkes ikke automatisk tilbake ved senere endring av restriksjon i privat feed; slike tilfeller må gjennomgås før produksjon.
- Ingen antallsgrenser fra DEMO-materialet i parseren; ressursbeskyttelse: XML-bytebudsjett 128 MiB som standard, kan justeres med WSET_PROPERTY_XML_MAX_BYTES. Eksisterende øvrige sikkerhets-, validerings-, minne- og tidsgrenser kan fortsatt påvirke store kataloger; ingen dokumentert ende-til-ende-kapasitetsgaranti.
- Feedinnstillinger viser automatisk gjenkjent format og faktisk valideringsmetode. Ingen øvrig UI-redesign.
- Ny servermotor kreves for RedSP; eldre runtime avvises ved aktivering av inkompatible feeds. Oppdater mal og serverens private PHP-runtime gjennom eksisterende publiseringsprosess. Installer/reparer eiendomsregister i v232+ erstatter ikke PHP-motoren.

## Verifisering
Kjør `node --test tests/universal-property-feed-v234.test.mjs` fra rotmappen. De tre DEMO-filene under tests/fixtures er testdata, ikke produksjonsinnhold. Se `qa-logs/v1.0.234/final.tap` (85 bestått, 10 utelatt, 0 feil) og `universal.tap` (7 bestått, inkludert i final.tap). Offline testmiljø har Node 22.16.0, under prosjektets krav 22.23.4. Windows-bygg, Electron, faktisk SFTP, PHP/cron og leverandørinnhenting er ikke produksjonsverifisert. Full historisk regresjon er ikke kjørt.

## Oppgradering
Ta sikkerhetskopi av lokalt prosjekt og serverens private register, XML, konfigurasjon og operatørdata. Bruk vanlig WSET-byggeprosedyre og eksisterende prosjekt; oppdater malen til 1.0.72 uten å erstatte kundens innhold. Test i isolert prosjekt/webrot før produksjonspublisering. Ingen ny manifestimport eller lisensserveroppdatering kreves. Ikke erstatt eksisterende bolig-XML med demofilene.
