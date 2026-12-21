# WSET v1.0.351 og MAL-12 v1.0.100 – WP04 Rental Translation Integration

Bygger på komplette WP03-pakker av WSET v1.0.350 og MAL-12 v1.0.99. Kandidat til praktisk verifisering.

## Endringer

- WSET sender prosjektets eksisterende språkverdier til utleieredigereren. Forhåndsvisningen bruker valgt innholdsspråk for blant annet faner, fakta, høydepunkter, fasiliteter, galleri og pris per natt. Administrasjonsknapper, dialoger og hjelpetekster ved tomme felt følger fortsatt redigeringsmiljøet.
- MAL bruker eksisterende uiText og propertyUi. Katalog, filter, sortering, søk, antall, sidebytte, detaljer, kalender, galleri, prisoverslag, feilmeldinger og de tre inaktive bestillingssidene viser lagrede tekster. Status erstattes uten å miste kontaktlenken. Kontaktlenken gjenbruker ui.property.detail.contactLink.
- Sideetiketten som kunne bli «undefined» er rettet. Kataloger med både ordinære boliger og demoboliger har ordinær fellesmelding og DEMO-merke bare på eksemplene.
- 122 WP01-felt er knyttet til 112 unike nøkler. Fordelingen er 30 bestilling, 33 katalog, 13 status, 9 supplerende fasiliteter og 37 detalj. 16 kjente fasilitetskoder har oppslag totalt. Noen opprinnelige tekstfelt er reservert og vises ikke av dagens mal. Kartleggingen i TRANSLATION-WP04-MAPPING.tsv er dokumentasjon. Den lastes ikke ved kjøring.
- Delte nøkler kan påvirke flere sider samtidig. Tekst som bare vises av klientskript kan ligge under felles maltekster i Språk. Lokale reserveverdier er beholdt.
- Ingen endring i Translation Engine v1.0.1, validering av språk, registerverdier, CSS, lagringsformat, databasetjenester eller skille mellom arbeidsversjon og publisert innhold. Ingen livebestilling eller betaling er aktivert.

## Slik oppdateres et prosjekt

1. Bruk WSET v1.0.351. Behold prosjektdataene og importer MAL-12 v1.0.100 i malbiblioteket. Velg den nye malversjonen for prosjektet.
2. Åpne Språk og bruk «Oversett manglende» for de aktuelle språkene. Kontroller også én manuelt redigert tekst. Eksisterende prosjektverdier skal beholdes.
3. Kontroller en utleiebolig med bilder og fasiliteter i katalog og detaljvisning. Tittel, beskrivelse og husregler følger egne innholdsfelt. Oversett disse i utleieredigereren ved behov.
4. Generer nettstedet og publiser til testmiljø. Kontroller det samme språket der. Det offentlige endepunktet bruker fortsatt den private utleiekatalogen. Lokal forhåndsvisning bruker prosjektets katalog. Endringer i faste visningstekster krever ingen omskriving av annonsepostene.
5. Kontroller at visning, prisberegning og galleri fungerer, at husreglene er beholdt og at ingen reservasjon eller betaling kan utføres.

## Tester og gjenstående kontroll

Alle 12 nye WP04-tester bestod. De 139 eksisterende testene som ble sammenlignet ga samme resultat per test på WP03 og WP04. Se qa-logs/wp04 for resultater og begrensninger. Praktisk Windows/Electron-test, PHP med database, faktisk oversettelsesmotor og publisert testside gjenstår.

## Videre arbeid

WP05 omfatter de generelle visningstekstene i layout, bunntekst, områdekarusell, tjenester, team og dialoger. WP06 gjelder dynamisk innhold. WP07 sammenligner forhåndsvisning med publisering. WP08 er samlet regresjonskontroll.
