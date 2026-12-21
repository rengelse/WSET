# WSET v1.0.68 — Dynamic Catalog Designer Preview

## Formål

Vis møbel- og interiørpakkene fra WSETs eksisterende `furnitureCatalog` direkte i Designerens lokale forhåndsvisning, uten separate data, kode i hver mal eller tilgang til leverandørenes interne kontaktdata.

## Endringer

- Innebygd, kontrollert katalogrenderer i `designer/engines/cbpm-astro-v1/lib/furniture-preview.mjs` med felles `cbpm-furn-*` mark-upkontrakt.
- Visning av **kun publiserte pakker fra aktive leverandører**. Utkast, arkiv og deaktiverte leverandører blir ikke med.
- Den eksisterende nettsiden `furniture` rendres med faktiske pakkekort, navn, kategorier, bilder, pris og oversatt innhold.
- Klikk på en pakke åpner den dynamiske detaljsiden i samme lokale Designer-server. Detaljen viser galleri, innhold per rom, tilvalg, levering, FAQ, boligkoblinger og rådgiverinformasjon når data finnes.
- WSETs eksisterende redigerbare hero-tekst og -bilde brukes også i katalogen.
- Presentasjonens CSS/JS lastes fra prosjektet når den har `public/furniture-packages.css` og `.js`. Ellers brukes WSETs kontrollerte fallback-visning. Ingen prosjektkode importeres eller evalueres av rendererens Node-miljø.
- Fra **Møbelpakker → Forhåndsvis** kan en publisert pakke åpnes i Designer gjennom knappen **Vis publisert pakke i Designer**.
- URL-ruting og lokale CSS/JS-ressurser er begrenset til den konfigurerte møbelsiden. Prosjekter uten møbelpakker beholder eksisterende forhåndsvisning.
- Windows-kildeinventaret oppdatert til å inkludere de nye programfilene.

## Bruk

1. Åpne et prosjekt med en nettsidemal som har siden «Møbler & interiør» aktivert (f.eks. Coastal Air v1.2.0).
2. Opprett en aktiv leverandør og en møbelpakke i WSET → Møbelpakker. Legg til hovedbilde og sett pakken til «Publisert».
3. Åpne **Rediger nettsted → Møbler & interiør**. Katalogen vises med de faktiske pakkene. Klikk en pakke for å se detaljene.
4. Alternativt: **Møbelpakker → Forhåndsvis → Vis publisert pakke i Designer**.
5. Bruk Møbelpakker til å redigere pakkedata; nettsidedesigner brukes til å tilpasse sidens overskrift, introduksjon, hero og malens utseende.

## Kompatibilitet

- Krever ingen endring av Coastal Air v1.2.0 eller annen mal som følger WSETs katalogkontrakt.
- Felles funksjonalitet er implementert i WSET. Malens egne stiler kan fortsatt bestemme det visuelle uttrykket.
- Dette endrer ikke nettsideeksport, SMTP, eiendomsimport, malregistrering, modularkitektur eller innhold i prosjektfiler.

## Tester og begrensninger

- 6 nye målrettede tester (data, routing, innhold, skjuling, språk, lokalt HTTP-kall med JS/CSS-respons).
- Regresjon: **460 bestått, 0 feilet, 155 hoppet over** i den komplette Node-testsuiten.
- Lokal Chromium-skjermbildetest lot seg ikke starte i dette miljøet. Visuell kontroll på brukerens Windows-installasjon gjenstår.
- Dette er kildekode, ikke en Windows-installer. For produksjonsutgivelse må WSET bygges og kontrolleres på Windows.
- Designer bruker samme innholds-/markup-kontrakt som Coastal Air v1.2.0. Ved vesentlig malspesifikk CSS/markup-endring må visuell samsvar kontrollere på nytt; renderer støtter ikke tilfeldig kjøring av template-JavaScript inne i WSETs Node-prosess.
