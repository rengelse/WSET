# WSET v1.0.289 – Native Property Service Layout Correction

Korrigering av installerte v1.0.288. Ingen redesign av øvrige WSET, ingen endring av Property Service v0.4.2, databasen, lisenskonfigurasjon eller produksjonsfiler.

## Feil og rettelse

v1.0.288 skjulte hele leverandørvisningen og sperret Synkronisering og Historikk når API-et ikke var tilkoblet eller registerstatus manglet. Dette avvek fra godkjent layout.

- Render hele Innkommende feeder fra første oppstart, også under innlasting, uten API og ved forbindelsesfeil. De eksisterende leverandørprofilene med logoer (RedSP og HabiHub i New; MediaElx i Used), tilkoblingspanel, tre innhentingskort og tilkoblingsstatus vises. Profiler er ikke bevis på at leverandørene er aktivert på serveren.
- Alle tre faner kan åpnes uten forbindelse; de fire panelene under Synkronisering beholdes. Historikk viser ukjent/utilgjengelig, aldri bekreftet tom ved feil. Serveravhengige mutasjoner er deaktivert og kontrollert i hendelsesbehandlingen når serverstatus ikke er bekreftet. Ingen antatt aktivering, boligantall eller innhentingsmetode vises som bekreftet.
- API-adresse og token beholdes i felles serverpanel på Innkommende feeder. Uferdige tilkoblingsfelter beholdes ved fanebytte innen arbeidsflaten; token settes som feltverdi, ikke HTML-attributt, og fjernes ved innsendelse. Maskert lagret token hentes ikke tilbake i renderer. Øyeikon for token og nyinnskrevet feedadresse. Eksisterende serveradresse beholdes ved blank feedadresse.
- Etter verifisert tilkobling leses leverandører og registerstatus fra API-et. Ved feil i serverlesingen vises samme layout med ukjente verdier. Ved gjenåpning forsøkes lagret forbindelse på nytt. Ingen XML-reserve eller lokal registeroverføring.
- Eksisterende CSS, hovedmeny, Property Service-klient, main/preload og API-/databaseversjon er uendret. Kun målrettet UI-korrigering samt versjons-, test- og dokumentasjonsfiler.

## Installasjon

UPDATE legges over v1.0.288-kildemappen. FULL SOURCE er komplett kildekode. Kjør `npm run dist`, installer og åpne normalt. Ingen miljøvariabler eller ny serverinstallasjon. Tidligere lokal API-konfigurasjon og lisensoppsett beholdes. Hvis ikke konfigurert: åpne Innstillinger → Eiendomsfeed New → Innkommende feeder, angi eksisterende HTTPS API og token, lagre tilkoblingen én gang. Used deler tilkoblingen. Ikke registrer RedSP på nytt hvis den finnes på serveren.

## Verifikasjon

- Reprodusert opprinnelig v1.0.288-feil med den utvidede Chromium-testen: den feiler på manglende `.wset-feed-layout` før tilkobling. Dette er forventet baseline-feil, ikke en feil i v1.0.289.
- 19 nettleserkontroller bestått med eksisterende settings-mount, CSS, logoressurser og simulerte API-svar. Inkluderer frakoblet New/Used, feil token, feil ved serverlesing, feil ved historikk og state-kall, gjenåpning og normal operativ arbeidsflyt. Logoressurser lastes fra pakkens faktiske PNG-filer gjennom testharness. Skjermbildene er utsnitt av faktisk rendret UI i testharness, ikke live Windows-skjermbilder eller designillustrasjoner.
- 48 Node-tester bestått, 0 feil, 2 hoppet over fordi eksterne lisensfixturer mangler. Pakkeinventar og electron-builder-konfigurasjon bestått. CSS byte-identisk med baseline.
- Komplett Windows NSIS-bygg og faktisk Alwaysdata-tilkobling må testes hos brukeren. Ingen produksjonsgodkjenning. Tidligere avgrensninger for full boligeditor, medier, prosjektredigering, serverbasert prisreduksjonsbadge, automatisk solgtstatus, lisens- og MAL-12-integrasjon er uendret. Worker på server kreves fortsatt for innhentingsjobber.
