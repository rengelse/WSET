# Smart Assistant v2.0.0 – selvstendig WSET-modul

Denne ZIP-filen importeres i **WSET → Generer nettside → Importer / oppdater modul-ZIP**.
Den skal **ikke** pakkes ut manuelt på webhotellet eller i CBPM-prosjektmappen.

- `backend/`: hele PHP-samtalemotoren. WSET/CBPM pakker nødvendige PHP-filer i `02-UTENFOR-WWW.zip`.
- `frontend/`: widget/kommunikasjon. Pakkes i `01-WWW.zip`.
- `styles/`: widget-CSS. Pakkes i `01-WWW.zip`.
- `module.json`: stabilt modulmanifest med versjon, grensesnitt og endepunkter.
- `tests/`: selvstendige modultester, kun i separat FULL-SOURCE-arkiv.

Nettstedet eier **adapteren** som binder modulen til sider og eiendomskatalog; den er ikke chatbotkildekode.
Modulens egne bygge- og installasjonsskript kjøres aldri av WSET. Ingen serverinstaller brukes.

Kjør modultest fra separat FULL-SOURCE-arkiv: `node --test modules/smart-assistant/tests/*.mjs`.

## 1.8.2-module.3 – Intelligence Foundation
- Katalogbasert stedsoppslag med entydige korte stedsnavn; ukjente eksplisitte stedsnavn med stor forbokstav gir ikke generelle treff.
- Prisintervall og omtrentlige budsjetter (tolkes konservativt som pristak i denne versjonen), samt enkelte tallord for soverom.
- Privat/felles basseng, gangavstand og nybygg/bruktbolig behandles som egne kriterier. Ukjente obligatoriske felt gir ikke treff. Valgfrie dokumenterte egenskaper kan påvirke rangering.
- Live-mapper støtter eksplisitte `listing_category` (`new`/`resale`) og `pool_type` (`private`/`shared`) dersom de finnes. Ingen gjetting fra tittel eller bassengflagget. Gangavstand er ikke dokumentert i live-adapteren.
- Kontrakt, frontend og endepunkter uendret. Full språk-, nettleser-, WSET-import- og webhotelltest gjenstår. Ukjente stedsnavn i fri tekst og sammensatte preferanser har fortsatt regelbaserte begrensninger.
- Regresjon: `php modules/smart-assistant/tests/dialogue.php` (syntetisk katalog).

## 1.8.3-module.4 – Personal Property Advisor
- Felles deterministisk rangering for søk og anbefalinger: obligatoriske kriterier filtreres først; antall dokumenterte oppfylte ønsker avgjør rangeringen. Ved likhet brukes større oppgitt areal hvis plass er et ønske, deretter lavere gyldig pris og stabil ID. Ukjente og ugyldige data gir ingen treffpoeng.
- Kortliste på inntil fire boliger ved personlige ønsker eller anbefalingsforespørsel; vanlig søk uten ønsker beholder inntil ti kort. Hele katalogen som adapteren leverer vurderes før kortlisten avgrenses.
- Individuell forklaring med registrerte fakta, oppfylte/ikke oppfylte/ukjente ønsker, og ingen udokumentert påstand om beste bolig. Ro og helårstilbud vurderes ikke uten datagrunnlag.
- Anbefalingsoppfølging revaliderer tidligere viste boliger mot gjeldende katalog og harde kriterier, og synkroniserer rekkefølgen med samtalens boligreferanser.
- Retter manglende/ugyldige detaljopplysninger (ikke null meter/0 € eller «uten basseng» når data mangler). Linjeskift vises i eksisterende systemmeldinger.
- Samme manifest, offentlige endepunkter og v1-responsfelter; kun modulversjonen er endret i manifestet. Ingen ny AI-leverandør.
- Test: `node --test modules/smart-assistant/tests/*.mjs` kjører struktursjekk, 13 eksisterende dialogkontroller og nye advisor-/kontrakttester. De nye forklaringene er lokalisert på alle elleve språk, men komplett språkforståelse og WSET/CBPM/produksjonsintegrasjon gjenstår. Syntetiske testdata brukes kun under test. Adapteren må levere dokumenterte felter for kategorier, bassengtype og avstand.

## 1.8.4-module.5 – Intelligent Comparison
- Én felles evidensbasert sammenligningsmotor for ordinære sammenligninger og verdi-/avstandsspørsmål; tidligere rådgivningsinngang delegerer til denne.
- Eksplisitte bolignumre og vanlige ordinale par refererer til siste søk/kortliste. Valgte boliger og rekkefølge bevares i separat sesjonskontekst; opprinnelig nummerering og søkekriterier endres ikke. Nytt søk/anbefalingsliste nullstiller valget. Ugyldige, dupliserte enkeltvalg og fjernede annonser gir avklaring, ikke et annet utvalg.
- Sammenligning viser pris, areal, arealgrunnlag, soverom, bad, bassengtype/status, kategori, strandavstand og pris per m². Ukjente/ugyldige verdier er ikke null og vinner ikke rangering; like verdier gir delte plasseringer.
- Pris per m² og største areal sammenlignes kun ved likt dokumentert arealgrunnlag (`built` eller `usable`). Live-mapper merker `built_area` som `built`; eldre snapshots uten grunnlag får ingen arealrangering eller kvadratmeterpris. Ingen vurdering av markedsverdi, investeringsavkastning eller uverifiserte strandavstander.
- Svartekst og eksisterende boligkort brukes uten nye offentlige felter; original søkenummerering angis i teksten. Ingen widgetdesignendring. Lokaliserte sammenligningssvar og eksplisitte nummerkommandoer testes på elleve språk; øvrige formuleringer er fortsatt regelbaserte, ikke full fri språkforståelse.
- Test: `node --test modules/smart-assistant/tests/*.mjs`, inkludert 44 nye sammenligningskontroller. Syntetiske testdata. Full WSET-import, reell katalog, nettleser og webhotelltest gjenstår.

## 1.8.5-module.6 – Website Knowledge Intelligence
- Felles tidlig nettsted-/tjenesteruting via `WebsiteKnowledge`, med gjenbruk av eksisterende konseptordlister og publisert kunnskapsrangering. Dynamiske tjenestenavn fra snapshot, flere relevante tjenester i samme svar og ingen hardkodet geografisk avvisning i denne ruten. Relevans er ikke en garanti for dekning, kapasitet eller tjenesteomfang.
- Bevarer boligfiltre, sist viste boliger og fokus ved tjenestehenvendelser. Eksplisitte boligsøk og testede boligoppfølginger har forrang. Ved flere mulige tjenester ber en generell prisoppfølging om presisering.
- Tjenestebeskrivelser og kilder gjengis fra snapshot. Kontaktlenke brukes bare når en passende, offentlig kontaktside finnes i dataene. Eksakte sidenavn og entydige enkeltord i publiserte titler/aliaser kan finnes. Eksisterende evidenssyntese og konflikthåndtering beholdes.
- Ekstra filtrering av eksplisitt merket demo-, sample-, draft-, skjult og deaktivert innhold i nettstedskunnskap, inkludert FAQ og ansatte. Umerkede data er fortsatt avhengige av at nettstedet eksporterer kun publisert innhold. Støtte for `no`/`nb` språkvarianter. Strammere kontroll av kodede traversal-stier i API-lenker.
- Konservative lokaliserte forbehold på alle elleve språk. Ikke en generell språkmodell; spørsmål om konkrete priser, omfang og dekning må avklares dersom kildene ikke dokumenterer dette. Ingen automatisk oversettelse eller ekstern kunnskapsinnhenting.
- Test: 57 nye kontroller (`tests/website.php`), totalt 154 funksjonelle kontroller, 5 Node-testsuitetester, 48 PHP-syntakskontroller (PHP 8.4.24). Inkluderer syntetiske tjeneste-/kildedata, direkte og indirekte tjenestespørsmål på elleve språk, bolig/tjeneste-veksling, manglende og skjult innhold, sikker URL og uendret responsstruktur. Ikke full språkforståelse eller verifisering av faktisk publisert innhold/URL. WSET-import, reell nettstedadapter, nettleser og produksjonswebhotell gjenstår. Ingen frontend- eller WSET-endringer; manifestets eneste endring er versjonen.

## 1.8.6-module.7 – Interactive Chat Experience
- Nummererte boligkort og valg av to eller flere konkrete boliger for sammenligning. Originale søkeposisjoner kommer fra PHP-konteksten; en ufullstendig/ugyldig referanseliste gir ingen aktive sammenligningsvalg. Eldre kort i samtalen er historikk, ikke aktive valg.
- Visuell sammenligningstabell med motorens lokaliserte, dokumenterte verdier, inkludert arealgrunnlag, kategori og ukjent pris per m². Nettleseren regner ikke ut egne kvadratmeterpriser. Ved avvik i tekstformat brukes ordinær svartekst og kort i stedet. Ingen nye offentlige JSON-felter: lesbar referanse- og kriterietekst sendes i eksisterende `text`-felt; parseren er bevisst konservativ.
- Separate visuelle blokker for aktive harde krav og eksplisitte myke søkekriterier. Livsstilspreferanser kan fortsatt være omtalt i ordinær rådgivningstekst. Grupperte, dedupliserte kildelenker; lokale, eksplisitt leverte `/assets/`- og `/uploads/`-bilder valideres og feilende bilder skjules. Live-adapteren leverer ennå ikke slike bildefelter, og `/api/property/image.php` og eksterne bilde-URL-er må avklares med nettstedets kontrakt før støtte kan aktiveres.
- Fjernet kunstig 900 ms ventetid; beholdt skriveindikator og tidsavbrudd. Hele eksisterende API-tekstgrense på 12 000 beholdes i frontend. Boligkort, tabeller og kilder lagres sammen med inntil 30 meldinger i samme fanes sessionStorage; nullstilling fjerner disse. Historikkdata kan være utdaterte og er ikke en ny katalogverifisering.
- 403/409 krever eksplisitt tømming av samtalen før nye forespørsler; ingen automatisk replay av nummererte valg mot en ukjent samtale. Reset avbryter forsinkede svar. Beholder naturlig Tab-rekkefølge i ikke-modal dialog, Escape/fokusretur og tilgjengelige valg. CSS forblir avgrenset til widgeten; eksisterende plassering mot flytende kontaktknapp beholdes. Flere faner kan fortsatt dele PHP-sesjon; ingen ny serverkontrakt for revisjons-ID er innført.
- Test: 22 nye PHP-presentasjonskontroller (176 totalt), 13 Node-testsuitetester (inkludert 7 nye JavaScript-tester med isolert DOM-/transportmodell og lokaliserte tabeller på elleve språk), 50 PHP-syntakskontroller. `python modules/smart-assistant/tests/browser.py` er en separat, valgfri Playwright/Chromium-regresjon med PHP-genererte syntetiske API-svar. Oppstart ble forsøkt, men miljøets Chromium-policy blokkerte testnavigasjon (`ERR_BLOCKED_BY_ADMINISTRATOR`), så faktisk nettleser-/mobil-/tastaturtest er **ikke bestått eller verifisert her**. Kjør testen i et tillatt lokalt testmiljø med Python Playwright og Chromium, eventuelt `CHROMIUM_PATH` til installert nettleser. WSET-import, reell katalog/nettstedadapter, visuell kontroll og webhotelltest gjenstår.
- Samme manifest og offentlige API-endepunkter som module.6, bortsett fra modulversjon; ingen WSET-/nettstedskode eller nye runtime-avhengigheter. Testverktøy er ikke produksjonsavhengigheter.

## 1.8.7-module.8 – Quality Assurance & Integration (UAT-kandidat)
- Fersk fane uten samtale-ID kan ikke lenger arve en tidligere serverkontekst; 409 og eksisterende eksplisitte nullstillingsflyt brukes. PHP-sesjonen er fortsatt felles mellom faner; nullstilling i én fane ugyldiggjør den andre. Samme ID i dupliserte faner er ikke isolert.
- Streng PHP-sesjonsmodus, eksakt JSON-medietype (parametre tillatt) og faktisk bytegrense ved lesing av HTTP-body, også uten Content-Length.
- Produksjonssnapshot og live-mapper filtrerer eksplisitt skjulte, deaktiverte, demo- og ikke-salgsannonser. Umerkede opplysninger må fortsatt være publiseringsfiltrert av nettstedet; dette er ikke en erstatning for adapterens autorisasjon.
- 22 nye PHP-kontroller og 22 reelle HTTP-kontroller med isolert, syntetisk to-rotsoppsett. Kjør `node --test modules/smart-assistant/tests/*.mjs` og `python modules/smart-assistant/tests/http.py`. Nettleserregresjonen `tests/browser.py` ble forsøkt, men blokkert av Chromium-policy. Se `QA-REPORT.md` for nøyaktig status og integrasjonskrav.
- Ingen nye runtime-avhengigheter, endepunkter eller manifestfelter. Kun versjon endret i manifest. Ingen WSET-/nettstedskode. Egen UAT-arbeidsbok distribueres separat. Ingen hybrid språkmodell eller eksterne AI-tjenester er innført.

## 1.8.8-module.9 – WSET import hotfix (første UAT-korreksjon)
- WSET rc.16 avviste `tests/browser.py` ved import. Begge Python-testfiler (`browser.py`, `http.py`) er derfor flyttet til separat QA-arkiv, ikke fjernet fra utviklingsgrunnlaget.
- Importer kun modul-ZIP. QA-arkivet skal bare pakkes ut over en separat lokal kopi av den utpakkede modulen, aldri importeres i WSET. Tidligere dokumenterte Python-kommandoer krever dette ekstra arkivet.
- Distribusjonskontroll bruker filendelsene fra original rc.16-modul. Ingen endringer i runtime, API, frontend eller manifestkontrakt utover versjonen. UAT-testplanen for 1.8.7 gjelder fortsatt. Faktisk WSET-import må bekreftes lokalt.


## 1.8.9-module.10 — Live catalogue compatibility
- Map authoritative `new_build`, `Town House`, explicit pool labels and `Beach: N Meters` from the existing CBPM public catalogue. Ambiguous pool types remain unknown. Beach distance does not establish a walking route.
- Prevent Villajoyosa from triggering the villa filter; support numbered detail follow-ups (`nr. 1` etc.). Count all relaxation matches before limiting cards.
- Regression checks added. Native XML integration requires PHP DOM and XMLReader; test fixtures derived from XML are not a substitute for that integration test. No new API fields or file types.

## 1.8.10-module.11 — UAT Corrections
- Correct small explicit budgets, follow-up geography, pool requirement removal, reference lookup, numbered factual questions and evidence-based recommendation explanations. Do not infer walking distances or sea views from incomplete data.
- Improve service/real estate routing, greetings, clarification and fallback to published links where approved service records are absent.
- UAT reconciliation against 193 original test IDs: 138 passed at the tested engine/API scope, 30 partial, 25 blocked. 41/50 P0 passed; nine partial. 137 HTTP dialogue scenarios (186 messages), 244 returned cards checked against XML-derived catalogue. Browser policy and native XML importer (missing PHP XMLReader/DOM) prevent full acceptance. See separate UAT workbook and JSON logs. No new UI features, manifest fields, public endpoints or WSET changes.

## 1.8.11-module.12 — UAT Corrections, Round 2
- Explicit language requests select an active website locale for subsequent assistant turns, retaining search context; reset removes preference. No automatic translation, new API fields or change to website/widget chrome language.
- If the original structured services registry is empty, the assistant can read the known localized, explicitly published legacy service-page sections. It excludes sample FAQ and fails closed on missing recognized boundaries. Describes proposed service areas only, with availability/scope disclaimer; never supplies an unverified price or service-area promise. A nonempty structured registry remains authoritative, including when filtering hidden items leaves no records. This compatibility fallback does not repair the WSET/Website exporter or discover arbitrarily renamed legacy headings. Staff and FAQs remain dependent on structured approved data.
- Recognizes a published province when there is no matching city (explicit province overrides a city), displays the province criterion and retains it in follow-ups. Uses only unambiguous documented terrace sizes to rank otherwise equal matches for larger terrace wishes, never inventing a threshold. Clarifies purchase help and subjective location questions instead of guessing.
- 41 new deterministic regression assertions. Actual deployment/browser acceptance, original XML import, WSET import/export and positive resale data remain separate gates. No changes to website or WSET sources; public endpoints and schema unchanged. The earlier standalone Python scripts are not included in the distributable ZIP.

## 1.8.12-module.13 – Import Hotfix
- WSET avviste QA-REPORT.md på modulens toppnivå. Distribusjonspakken inneholder nå bare README.md, module.json, godkjente runtime-stier og frontend/CSS. Alle testfiler og QA-rapporten bevares i separat FULL-SOURCE-arkiv (ikke for WSET-import).
- Pakker/validerer faktiske ZIP-stier med positiv sti-liste, ikke bare filendelser. Kjør `python package-wset.py <output.zip>` fra FULL-SOURCE-arkivet.
- Ingen endringer i runtime, API eller frontend fra 1.8.11-module.12. Manifestets eneste endring er versjonsnummer. Faktisk WSET-import må fortsatt bekreftes.

## 1.9.0-module.14 – Intelligent Action Framework
- Første handlingsmodell: `open_property` for én entydig bolig i søk, anbefaling eller detaljsvar. Tilbudet er bundet til nøyaktig det returnerte boligkortet og den eksisterende CBPM-ruten `/<locale>/eiendommer/bolig.php?id=<id>`. Ingen automatisk navigasjon. Brukeren velger «Ja, vis boligen» eller «Ikke nå». Flere treff bruker eksisterende kort og nummerert detaljvalg.
- Validering både i PHP og klient: lukket handlingsregister, støttede lokaler, positiv numerisk ID, nøyaktig lokal rute, ingen ekstra parametere, ingen eksterne URL-er, ingen handling uten gyldig kort. Forslag fjernes ved ny melding/nullstilling og lagres ikke i historikken. Chat-historikken bruker eksisterende sessionStorage.
- Kapabilitetsforhandling: ny klient sender HTTP-header `X-WSET-Assistant-Actions: 1`; svar får valgfri `actions`-liste med `type`, `property_id`, `url`. Uten header eller med ukjent versjon beholdes nøyaktig eksisterende fem felter. Manifest og endepunkter uendret bortsett fra versjonsnummer. Nytt API-felt må koordineres dersom nettstedets egen validator brukes på de utvidede svarene.
- Liten regresjonsrettelse: «Hva med bruktbolig?» etter detaljvalg skal endre søk, ikke besvare kategorien til den fokuserte boligen.
- Tjenesteeksport uendret. Boligmodal, kartstyring, tekstlig ja/nei og synkronisering av aktiv bolig fra nettsiden er senere faser. Faktisk WSET-import, nettleserklikk og boligsiden med original XML-import må bekreftes.

## 1.9.1-module.15 – Interactive Property Viewer
- Forhåndsvisning fra de nyeste boligkortene, eller ved eksplisitt bekreftelse på ett entydig boligforslag. Native dialog i topplaget, lukk/ESC, tilbake til samtalen, forrige/neste bolig og bilde. Fullskjerms CSS på mobil. Komplett boligside forblir en ordinær intern lenke.
- API-utvidelse `X-WSET-Assistant-Viewer: 1` gir `property_views`, strengt bundet til returnerte boligkort og numeriske publiserte CBPM-ID-er. Eldre klienter får uendret svar. Ingen nye endepunkter.
- Gjenbruker `cbpmPropertyImageURL` fra nettstedets `api/property/media-url.php`. Kun godkjente foto; ingen plantegninger, ingen server-side bildenedlasting. Maks 50 foto per bolig og inntil 10 returnerte boliger per visning, ikke en ny katalogbegrensning. Eksterne bilder lastes fra leverandøren med no-referrer; lokal bildesti må følge nettstedets eksisterende kontrakt. Uten mediehjelper eller godkjente bilder vises ikke et erstatningsfoto.
- Viser oppgitt pris, rom, arealgrunnlag, kategori, referanse, terrasse, oppgitt strandavstand og bassengtype når kjent. Personlig vurdering vises bare ved faktisk anbefalings-/rangeringstreff. Ingen automatisk endring av valgt bolig i serverens samtalekontekst ved å bla lokalt; dette hører til neste integrasjonsfase. Kartfanen er utsatt, ingen fiktiv kartvisning.
- Ingen endringer i WSET, Website eller tjenestekunnskap. Faktisk import, visuell desktop/mobiltest, bildeleverandørtilgjengelighet og original XML-import gjenstår.

### 1.9.2-module.16 – Intelligent Navigation & Maps
- Kartfane med ett/flere boligpunkter fra publisert katalog, gjenbruk av nettstedets MapLibre og kartstil, eksplisitt lenke til kartoversikt med fokus-ID.
- Valgt bolig i modal eller på eksisterende detaljside kan brukes som konteksthint uten å endre tidligere resultatnummerering. Kartforslag forhandles separat, gammel API-kontrakt beholdes.
- Respekterer publiseringsbrytere for boligkategoriene. Aktiver nybygg i WSET hvis nybygg skal vises. Ingen endringer i tjenesteeksport.

## 1.9.3-module.17 – Dynamic Website & Service Intelligence
- Structured service retrieval uses authored names and documented care terms, with multilingual query vocabulary, rather than relying on fixed project IDs. New service names are searchable after publication; sources are linked only from an existing published page or record. Unknown service requests do not establish a service offering. Prices, availability and coverage are not inferred.
- The live property adapter checks publication gates before invoking the XML reader. A production catalogue exception is isolated from website knowledge; explicit property searches and map requests report unavailability rather than a misleading empty result. Website registry validation remains fail-closed.
- The existing qualified page-text fallback remains for legacy empty structured service snapshots. Sample records are not asserted as confirmed offerings. WSET rc.27 still does not export detailed service `items` or provide full per-section provenance; the module cannot invent that content.
- Actual WSET rc.27 import and original Website staging functions tested in isolated copies, no changes to either project. Only no/en/es are active in the provided rc.27 project; the other languages use controlled test records. No visual browser or original PHP XML-import verification in this release.

## 1.9.4-module.18 – Guided Customer Journey
- Nytt valgfritt `journey`-felt ved `X-WSET-Assistant-Journey: 1`. Gamle klienter får uendret svar. Neste steg foreslås ut fra resultatet: anbefaling, sammenligning av 2–4 viste boliger, endre søk og kontakt. Ingen automatisk forespørsel eller navigasjon.
- Kontaktknapp i boligmodalen følger den valgte boligen. Gjenbruker rc.27 sin eksisterende `/contact/?properties=<id>&property=<reference>#contact-form`-kontrakt. ID og referanse bindes til validert boligkort; kontaktsiden må finnes i publisert kunnskapsregister for samtalens språk. Nettstedet revaliderer publiserte bolig-ID-er ved forhåndsvisning og eventuell innsending. Ingen ny innsending, bestilling eller lagring av personopplysninger i assistenten.
- Eksplisitte visningsforespørsler håndteres uten å gjette bolig: ved flere alternativer kreves et boligvalg først. Svar angir at visning ikke er bestilt. Kontakt uten valgt bolig åpner ordinær kontaktside.
- Tjenestesvar får relevante navigasjonslenker til publisert tjeneste-/kontaktside. Nye handlingsknapper er ikke lagret som kjørbare handlinger i chatloggen. 11 språk for veiledning; ingen endringer i eksisterende nettsted eller WSET.
- Se QA-REPORT.md i FULL-SOURCE for avgrensninger og reproduserbare tester.

## 1.9.5-module.19 – Hybrid Integration & QA
- Fase 5: kvalitetssikring, ingen ny produktfunksjonalitet. Frontend tolker nummererte boligkort, aktive krav og sammenligning etter samtalens språk (forhandlet `journey.locale`), ikke bare sidens språk. Grensesnittets faste etiketter følger fortsatt nettsidespråket. Presentasjonsspråket følger også chatloggen ved navigasjon.
- Engelsk kartkommando krever faktisk kartforespørsel, ikke bare tegnsetting. Svarformatet filtrerer eksplisitt skjulte, eksempelmerkede, upubliserte eller ikke-salgsannonser og avviser ugyldig URL-koding. Tidligere kortnummer beholdes.
- Verifisert mot original rc.27-modulimport og staging av kunnskap; ingen endringer i WSET eller CBPM Website. Se QA-REPORT.md i FULL-SOURCE. Visuell godkjenning, full nettsidebygging, original XML-import og reelle bruktboliger gjenstår. Ikke produksjonsgodkjent.

## 1.9.6-module.20 – Premium UI & UX Refinement
- Chatten posisjoneres ved starten av nye svar. Diskret snarvei til siste melding; søkekort viser tre først, med ekspandering av alle kort i svaret (eksisterende servergrense på 10 kort beholdes).
- Kompakte boligkort, eksisterende validerte bilder, lokaliserte standard boligtyper og avstandsformat i modal. Galleri med miniatyrer, enklere navigasjon og spesifikasjoner.
- Sammenligning åpnes på eksplisitt klikk i egen dialog. Serverens ni dokumenterte egenskaper, vis bare forskjeller, fremheving av dokumenterte min/maks-verdier, strukturerte nøkkelfunn. Pris/m² benytter serverens verdier, ikke klientberegning. Faktisk anbefaling vises bare når den er mottatt. Kart og boligvisning gjenbruker eksisterende viewer som en overliggende dialog; lukk den for å returnere til sammenligningen.
- Gamle sammenligninger kan leses fra historikk, men får ikke utdaterte live-handlinger. Ingen endringer i backend, WSET, nettsted eller tjenesteeksport.
- Full nettleser- og mobilgodkjenning er ikke gjennomført: Chromium blokkerer lokal navigasjon med ERR_BLOCKED_BY_ADMINISTRATOR. Se QA-REPORT.md i FULL-SOURCE.

## 1.9.7-module.21 – Human Conversation & Response Refinement
- Minimum 850 ms visible thinking time on fast successful responses, without extra wait on slow responses or errors; reset cancels pacing.
- Localized presentation for known response introductions and singular/plural, expandable criteria and evidence, compact next steps and progressive reveal. Authoritative API text, numbers and safety qualifications remain intact.
- No backend, WSET, website or property-data changes.

## 1.9.8-module.22 – Conversational Intelligence & Personality
- Valgfri behovsavklaring ved en generell kjøpsintensjon eller et frittstående havutsiktønske, ett spørsmål om gangen. Direkte søk omgår avklaringen. Hopp over med «Vis boliger nå».
- Bungalow som egen type; kontekstuelt budsjett som «150 tusen». Havutsikt krever eksplisitt `Views: Sea` i kildeegenskapene; manglende verdi forblir ukjent. Strandavstand er ikke dokumentasjon på havutsikt.
- Eksisterende konfigurerte visningsnavn, skriveindikator, samtaletiming og visningsmoduler beholdes. Ingen ekstern AI-tjeneste.
- Avklaringsspørsmål og hurtigvalg på 11 språk; fri språkforståelse er fremdeles regelbasert. Ytterligere alternative søk behandles separat.

## v1.9.10-module.24 – Assistant Identity Foundation

Optional public config `identity` with schema `wset-assistant-identity-v1`. Profiles `standard`, `alba`, `luna`, `clara`, `custom`; optional name, tone, avatar, accent, localized subtitle/welcome/shortcuts, typing and minResponseMs. Missing/unsupported configuration preserves existing behavior. No new API or backend dependencies. See WSET-IDENTITY-HANDOVER.md in the FULL-SOURCE distribution for full contract and editor tasks. Identity currently changes presentation and standard greetings, not the semantic engine. rc.27 exports legacy settings only.

## v1.9.11-module.25 – Universal Assistant Architecture & Contract
- Adds five isolated PHP foundation files: IndustryAdapter, AssistantCapabilityRegistry, UniversalAssistantContract, UniversalKnowledgeContract, UniversalActionContract. See `UNIVERSAL-ASSISTANT-CONTRACT-v1.md` in FULL-SOURCE for the architecture, contract and WSET handover.
- No existing production PHP, JavaScript, CSS, HTTP contract or configuration changed; manifest changes version only. Existing CBPM assistant remains the active runtime. New contracts are not invoked in the current entry point. No WSET or website updates.
- New generic adapter in tests is a stub, not a working business assistant. Additional industries and universal dispatcher/presentation are future phases. No external AI service.
- Run `node --test modules/smart-assistant/tests/*.mjs` or `php modules/smart-assistant/tests/universal-contract.php` from FULL-SOURCE. Import only module ZIP in WSET.

## v1.9.12-module.26 – Smart Assistant Core Separation

Shared turn preparation, social recognition, legacy result shaping, website-source interface and website knowledge loading/filtering are now extracted and used by the existing property assistant. The new `AssistantCore` dispatcher is independently executable with a trusted descriptor, registered adapter and published inventory. It implements neutral dialogue, locale selection and isolated project/adapter state, without loading a property catalogue. Its private text-only turn envelope rejects unsupported actions, evidence fields and capabilities. The HTTP entry point still uses the legacy assistant; existing property behavior and public API remain unchanged. See the full-source `CORE-SEPARATION-v1.md` for contracts and the migration boundary. No WSET changes required.

## 1.9.13-module.27 – Real Estate Adapter
- `Assistant` is the backwards-compatible facade, `RealEstateAdapter` implements the universal industry interface, and `RealEstateEngine` contains the existing property engine unchanged except its class declaration/comment.
- Universal Core can call the actual adapter in private text-only mode. Full legacy metadata and HTTP negotiation remain intact on the production compatibility path. Typed knowledge/actions/presentation and common website routing remain module 28 work.
- Tests: 60 Node tests, 38 dedicated adapter assertions, 162 reconstructed dialogue scenarios / 242 turns with zero differences. WSET import and original rc.27 staging pass. No WSET or website source changes.

## 1.9.14-module.28 – Universal Knowledge & Action Contract

Opt-in private `AssistantCore` now accepts a project-scoped published website snapshot and resolves typed catalogue references through `CatalogueEvidenceSource`. The common catalogue model contains typed prices, attributes, approved images, coordinates, accepted filters and declarative user-confirmed actions; comparison rows preserve unknowns and units. The Real Estate adapter maps existing published records into this contract. Existing public HTTP, frontend and two-ZIP deployment remain unchanged. See FULL-SOURCE documentation for the contract and constraints. This is not yet a new public universal API or renderer.

## 1.9.15-module.29 – Generic Business Adapter
- Private universal Core supports general business knowledge, explicit category listing, curated aliases and source-scoped follow-ups, plus optional typed product catalogue. No property catalogue required. Existing public API, browser code and manifest engine unchanged; activation on a general WSET site requires the next integration phase.
- See `GENERIC-BUSINESS-ADAPTER-v1.md` in FULL-SOURCE for construction, export contract and limitations. Test: `php modules/smart-assistant/tests/generic-business.php`.

## 1.9.16-module.30 – Universal Runtime & API Dispatcher
- The same public POST endpoint selects a trusted server-side adapter from `app/assistant/snapshot/universal-runtime.json`. Missing descriptor retains the legacy Real Estate route unless private `status.php` declares `universal_runtime_required => true`.
- Explicit universal deployments use the common Core and either Real Estate or Generic Business. The `X-WSET-Assistant-Universal: 1` request header adds `universal` typed presentation; it cannot select the adapter. No private context is returned. Old clients receive a five-key text/source response in explicit universal mode; keep existing property sites in legacy mode until module.31 frontend is ready.
- Project/adapter/capability policy changes invalidate the current conversation. The server enforces existing origin, CSRF, rate and locale controls. Invalid configured deployments fail closed.
- WSET and website code, public scripts and CSS remain unchanged. Export of the new descriptor and typed frontend follow in later phases. See FULL-SOURCE documentation.

## 1.9.17-module.31 – Universal Frontend & Presentation
- Existing live client negotiates `X-WSET-Assistant-Universal: 1` in addition to legacy headers. Legacy responses continue through unchanged property presentation. Typed responses use industry-neutral cards, typed facts, multi-currency formatting, separate preview and comparison dialogs, a shared MapLibre loader, and validated user-triggered links. No backend changes.
- Typed comparison is presented outside chat; only the latest turn offers executable UI controls. Session storage keeps text (and a compact summary), not typed catalogue data or action offers.
- Optional public `universalPresentation` hint (`schema: wset-assistant-presentation-v1`, adapter, capabilities) selects welcome defaults only. The private module.30 runtime descriptor remains authoritative. WSET integration follows. Generic Business presently supports catalogue search/detail only; universal comparison/map/enquiry UI is exercised using typed test data/Real Estate contracts, not additional business capabilities.
- See UNIVERSAL-PRESENTATION-v1.md in FULL-SOURCE for contract and limitations.

## 1.9.18-module.32 – Universal Export Contract & QA
- Referansevalidator for publiseringsplan (UniversalExportContract.php). Den genererer privat runtime, status-patch og offentlig presentasjon/identitet fra godkjent renderer-evidens. WSET må fortsatt implementere den faktiske eksportintegrasjonen; ingen automatisk utrulling.
- Valgfri lokalisert fieldLabels per aktivt språk, projisert som label på attributter, filtre og sammenligningsrader. Eldre runtime-format og legacy API beholdes.
- FULL-SOURCE inneholder export-preflight.php, eksempeldata, dokumentasjon og tester. Kjør `php export-preflight.php examples/business-publication.json` for en JSON-publiseringsplan (ingen filskriving på server).

## 1.9.19-module.33 – Cross-industry Acceptance Testing

Universal estate viewer focus, property-specific enquiry URLs, and conservative partial service title matching are corrected. Existing legacy API remains unchanged. WSET v1.0.8 imports this module but its explicit universal export allowlist requires approval of module.33 in a later editor version. See FULL-SOURCE QA and WSET handover. This release is an acceptance candidate, not a production-certified v2.0.0.

## 2.0.0 – Universal Smart Assistant
- Versjonsfrys basert på module.33. Ingen endring i PHP, JavaScript, CSS, kontrakter eller endepunkter.
- Én modul med Real Estate og Generic Business. Eksisterende kompatibilitetsmodus beholdes.
- Distribusjonsversjon for akseptansetesting, ikke produksjonsgodkjent. WSET v1.0.8 må eksplisitt godkjenne 2.0.0 for universell eksport; se WSET-V2-HANDOVER.md i FULL-SOURCE.
- Full visuell UAT, separat bedriftsmal, original XML-import og produksjonspublisering gjenstår.
