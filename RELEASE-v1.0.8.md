# WSET v1.0.8 – Smart Assistant Industry Integration

**FULL-SOURCE testkandidat.** Basert på opplastet WSET v1.0.7. Smart Assistant v1.9.18-module.32 er uendret og importeres separat. Ingen ny nettsidemal eller modul er bundlet. Eksisterende prosjektfiler beholdes.

## Endringer
- Innstillinger → AI-chat → Bransje og funksjoner: kompatibilitetsmodus (standard), automatisk fra malkategori, Real Estate eller Generic Business. Samtale er alltid aktiv. Valgene lagres per prosjekt sammen med eksisterende identitet og modulreferanse.
- Universell testeksport er eksplisitt opt-in og krever nøyaktig module.32. Andre versjoner må verifiseres før de åpnes i denne kontrakten. Eksisterende legacy-eksport beholdes.
- WSETs betrodde eksportkode genererer `app/assistant/snapshot/universal-runtime.json` utenfor webroten, setter `universal_runtime_required` i privat status.php, oppdaterer offentlige JSON-konfigurasjoner og filhasher. Ingen importerte modulskript kjøres for validering.
- Kunnskap projiseres fra publiserte prosjektdata og dokumenterte ruter. Skjult/eksempelinnhold utelates, tjenestepunktlister inkluderes bare når teksten finnes i eksportert side. Lokaliserte boligetikketter på 11 språk. Kapabiliteter begrenses av godkjent renderer og publiserte data.
- Kun Mediterranean Premium (cbpm-astro-v1) er godkjent for denne integrasjonstesten. Generic Business kan testes med eiendomssiden deaktivert. Ingen ny bransjerenderer, FAQ- eller generell produktkatalogeksport i denne versjonen.

## Installasjon og testing på Windows
Pakk ut FULL-SOURCE i ny mappe, bruk Node-versjonen angitt i package.json, kjør `npm install`, `npm test` og `npm run designer`. Ta backup av prosjekt/workspace før oppdatering. Importer module.32 separat i modulbiblioteket og velg den for testprosjektet. Lagre prosjektet. Vanlige prosjekter forblir i kompatibilitetsmodus med mindre du eksplisitt velger universell modus. Ikke endre et produksjonsprosjekt for å utføre første universelle test.

## Publisering og tilbakeføring
Universell modus er **testeksport**, ikke produksjonsgodkjent. WSET blokkerer direkte serverpublisering av denne modusen og stanser også direkte nettstedspublisering dersom universell runtime allerede ligger på serveren. Bruk separat testkonto. Steng nettstedstilgang under overføring; installer begge ZIP-filer fra samme eksport, 01-WWW i webroten og 02-UTENFOR-WWW i kontomappen utenfor webroten. Kontroller begge før tilgang åpnes. Les generert `WSET-assistant-deployment.txt`. Ved tilbakeføring må gammel `app/assistant/snapshot/universal-runtime.json` fjernes eksplisitt, og matchende offentlig/privat eksport installeres. Ved deaktivering fjernes gamle assistentfiler, behold ny deaktivert status.php; ikke slett XML, config, storage eller andre prosjektdata. Ingen live-overføring er utført i QA.

## Verifisering
- Ny sluttkjøring `npm test`: 256 tester, 231 bestått, 0 feil, 25 hoppet over. De sju nye bransje-/eksporttestene består. Hoppede tester er hovedsakelig eldre eksterne fixture-oppsett samt Sharp. Node v22.16.0 i testmiljøet er lavere enn package.json-kravet >=22.23.4; Windows-installasjon med deklarerte avhengigheter er ikke verifisert.
- Tidligere fase: `tests/assistant-industry-project-check.mjs` med faktisk rc.27 prosjekt og module.32, original offline-renderer/staging/pakkeskript, injisert runner og lokale Astro/MapLibre-avhengighetsfixtures (ikke komplett Astro-bygg). Real Estate: 176 konfigurasjoner, 402 offentlige og 100 private oppføringer i WSETs ZIP-map. Generic Business: 143, 201, 100. Begge: 88 kunnskapsoppføringer (11 språk); kun én reell testtjeneste aktivert; ingen ansatte/FAQ. Testpakker er ikke distribusjonsfiler.
- Sluttkontroll av de samme to arkivene: ZIP CRC, alle offentlige manifesthasher og privat/offentlig separasjon kontrollert. PHP-referansevalidator fra module.32 gir samme runtime etter at referanseinput er synkronisert med faktisk prosjekt-ID og lokaliserte feltnavn (paritet, ikke uavhengig bevis på all rute-/kapabilitetsproveniens).
- Lokal PHP 8.4 HTTP-test direkte fra begge arkiver, uten å erstatte assistentmotoren: tjenesteliste, spesifikk tjeneste og kontakt, riktig adapter og 503 ved manglende påkrevd runtime. Ingen original XML-import eller reelt boligsøk i denne sluttkontrollen.

## Begrensninger og neste fase
Mange eksisterende malbaserte nettsideseksjoner eksporteres bare med tittel; fullstendig brødtekst, alle selskapsopplysninger og generell produktkatalog krever videre mapping. Generell bedriftsadapter kan dermed ikke besvare alle spørsmål ennå. Bransjevalg er avgrenset til implementerte adaptere, ikke spesialisert restaurant/hotell etc. Visuell Electron/Chromium/mobil, full Astro, faktisk serverinstallasjon, automatisk oppdateringspakke, original XML-import, reell bruktbolig og separat ikke-eiendomsrenderer gjenstår. Ikke en ferdig Windows-installer eller produksjonsgodkjent universell løsning. Neste fase: module.33 cross-industry acceptance med v1.0.8 som testgrunnlag.
