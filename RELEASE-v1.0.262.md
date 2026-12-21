# WSET v1.0.262 – Property Feed & Import Queue Recovery

Status: testkandidat, ikke produksjonsklar. WP01 implementert, teknisk akseptanse åpen.
Basis: godkjent v1.0.261. v1.0.256 brukes som funksjonell referanse. MAL-12 v1.0.88 uendret.

## Endring
- F01–F03: egen lesemodell for importkøen, uavhengig av publiseringsklargjøring. Verifisert serverregister og serverbekreftet snapshot/digest; parser i lesemodellen, eksisterende full skjemavalidering og publiseringskontroller beholdes ved eksplisitt handling. Ingen skjult innhenting eller skriving av leverandørinnstillinger, snapshots eller reviewbeslutninger under lesing.
- F02: sist tilgjengelig visning i minne, avgrenset til prosjekt og servermål. Tidligere validert lokal visningscache kan leses som fallback, ikke registerfasit. Ingen krav om XML-backup. Uten pålitelig data er antall ukjent, ikke 0. Ved uventet IPC-feil vises ukjent; ikke ukritisk cache fra forrige mål.
- F04: samme modell for Oversikt og Eiendomsfeed; status og revisjon følger visningen. To leverandører testes uavhengig.
- F05: konfigurasjonsavvik vises, ingen skjult migrering. Eksplisitt lagring, gjenåpning og innhentingsarbeidsflyt ferdigverifiseres i WP02.
- Kjent kontraktavgrensning: IPC for importkø returnerer full visningsmodell også ved eldre paginerte/selectionOnly forespørsler. Nåværende UI bruker viewSnapshot. Eldre kallere er ikke verifisert og kontrakt må følges opp før stabil leveranse (F17/F24).
- Ingen endring i RedSP-statusregler, prisautomatikk eller publiseringsmotor. Fysisk XML-import fjernes først i WP02 (F25). Ingen ny backupmodul. F27 avgrenset til eventuell backup av egne annonser. F27 P1 er foreslått, eksisterende prioritet beholdt inntil godkjenning.

## Testresultater
Linux, Node 22.16.0 (under deklarert minimum 22.23.4). 24/24 nye tester bestått, full testpakke 1549: 1182 pass, 101 fail, 266 skip. Baseline 1525: 1158 pass, 101 fail, 266 skip. Multisett av TAP-navn for alle ikke-beståtte tester er identisk. Ingen eksisterende tester omskrevet. Første målrettede kjøring: 45 pass, 3 skip, 0 fail. Full testlogg fra endelig kode vedlagt. De 101 avvikene og 266 hoppede testene er fortsatt åpne.

Simulert transport, syntetiske data; ikke faktisk PHP-HTTP, Windows/Electron, komplett RedSP-produksjonsfeed eller webhotell. Ingen produksjonsdata berørt. F18 fortsatt åpen. 27 forbedringspunkter, 58 pipelines, 132 akseptansescenarier videreført; ingen punkter endelig lukket.

## Pakker / test på isolert prosjekt
FULL inneholder hele kildekoden. UPDATE er overlay for eksakt original v1.0.261, ingen slettinger. Ikke installer over prosjektdata eller webhotell. Behold programkoden v261 separat, pakk ut FULL i egen programmappe eller bruk UPDATE på en separat kopi av v261-programmappen. Bruk eksisterende installasjonsprosedyre fra README og støttet Node/Electron-miljø. Test kun mot isolert testprosjekt/servermål. Ingen ny MAL-12 eller PHP-patch er nødvendig for WP01. Ikke endre cron, kilderegister eller leverandørinnstillinger for å teste visning. Ved rollback bruk original v261 programmappe; ikke gjenopprett leverandørregisteret fra lokal cache.

Kontroller begge kategorier, samme køstatus i Oversikt og Eiendomsfeed, serverfeil etter vellykket lesing, ukjent når data mangler, at én feilende kilde ikke hindrer annen verifisert kilde, og at konfigurasjon ikke endres. Ingen publisering i produksjon som del av denne testen.

Neste arbeidspakke: WP02, tre URL-baserte innhentingsvalg og automatikk. Praktisk WP01-verifisering først.
