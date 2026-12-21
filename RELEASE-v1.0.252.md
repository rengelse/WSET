# WSET v1.0.252 – Separated Property Feed Administration

- Innstillinger: seksjonen Funksjoner erstattes av XML & eiendomsfeeder, med separate sider Nye boliger og Brukte boliger. Eksisterende komponenter, design og lisensrettighet feeds.configure gjenbrukes.
- Nye boliger viser RedSP og HabiHub som standardprofiler; Brukte boliger viser MediaElx MLS. Innkommende feeder, synkroniseringsvalg, historikk og lokale XML-filer filtreres per side. Ingen gjentatte kategorititler i leverandørlisten. Legg til leverandør er fjernet. Nye vilkårlige leverandører avvises også i WSETs IPC-handler. Eksisterende egendefinerte kilder beholdes synlige i sin kategori; eldre ukategoriserte kilder vises under Nye boliger. Ingen automatisk sletting eller endring av lagret tilkobling. Kjente leverandører vises på riktig side og får fast kategori ved eksplisitt lagring. Eldre blandet kategori beholdes inntil lagring; kategoriendring beholder ID og krever nytt validert snapshot. Serverstyrte kilder overfører endret kategori gjennom eksisterende serverkanal.
- Egne boligannonser kan opprettes bare fra Brukte boliger. Kategori er låst som bruktbolig ved ny opprettelse. Backend avviser ny egen nybyggannonse og endring av eksisterende kladdkategori. Tidligere egne nybyggannonser beholdes redigerbare med opprinnelig kategori; eksisterende private XML, bilder og eksportmekanisme beholdes av kompatibilitetshensyn.
- Ingen endring av mal, lisensmanifest, prisalgoritme eller PHP-runtime. Ingen automatisk endring av eksisterende publiserte eiendommer.

## Verifisering
- 87 utvalgte Node-tester: 85 bestått, 0 feilet, 2 hoppet over (eksterne lisensservermiljøer). Inkluderer blokkering av nye egne nybygg, faste leverandørkategorier, eldre annonser og kilde-ID-er, ny validering etter kategoriendring, historikk, prisautomatikken, eksport og redigeringsøkter.
- Fire Chromium-kontroller med WSETs renderere og simulert IPC: adskilte leverandørprofiler og historikk, egne annonser kun fra bruktboligfanen, kategoriavgrensede lokale filer og tidligere tomtilstandslogikk.
- Eldre testforventninger for kategorivalg og felles leverandørpanel er endret i tråd med godkjent funksjonalitet. Tidligere nybyggtestene bruker nå et historisk nybyggutkast som testfixture, slik at bakoverkompatibilitet fortsatt verifiseres.
- Filinventar og Electron Builder-konfigurasjon kontrollert. Windows-kompilering, ekte MediaElx MLS-feed og produksjonsserver er ikke verifisert.

Bygg: npm run dist. MAL-12 v1.0.81 beholdes. Ingen ny nettstedspublisering kreves.
