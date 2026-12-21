# WSET v1.0.281 – Publication Performance, Cache & Recovery

Basis: WSET v1.0.280, MAL-12/PHP v1.0.95 (uendret). Ingen ny PHP-patch.

## Korrigeringer
- Midlertidig prosjektøkt-cache i RAM for New/Used. Søk, filtre, side, visningsform og valg holdes separat ved vanlig navigering. Lokalt revisjons-/servermålsoppslag før gjenbruk. Ved endret mål forkastes cache; ved endret grunnlag eller feil sperres gamle data før ny lesing. Ingen automatisk feedinnhenting ved vanlig navigering. Publiserte eiendommer gjenbruker eksisterende backend-registercache når servermål er uendret. Cache er ikke autoritativ og erstatter ikke servervalidering ved skriving.
- Vis køfeil også når boliger er synlige, og tilby Kontroller køstatus (lesing, ikke ny leverandørinnhenting). Tidligere rapportert sperre forsvant spontant hos bruker; faktisk serverårsak er ikke bekreftet.
- Massepublisering gjenbruker fersk registerkontroll etter feedvalidering i ordinær flyt. Testet faktisk handler med simulert transport: tre registerlesinger mot fire i tidligere kode. Identitetskobling med manuell bekreftelse beholder ny kontroll. Lokal godkjenningsbeskrivelse leses én gang per kilde og operasjon. Tid per fase returneres i IPC-resultat ved ordinær fullføring; faktisk publiseringstid er ikke målt på webhotellet. Ingen endring av batchstørrelse, ingen parallelle skriverunder og ingen automatisk gjentakelse av ubekreftet transaksjon.
- Analytics: ved manglende privat lagring og tidligere kjent installasjon kan man godkjenne ny installasjon eksplisitt. Avbryt er standard. Delvis lagring og utrygge mapper avvises. Samme servermål kontrolleres på nytt før planlegging, og konfigurert lesetilgang beholdes gjennom eksisterende installasjonsflyt. Kjente tidligere MySQL-installasjoner og gjenopprettet rapporttilgang er ikke omfattet av nyinstallasjon. Ingen historiske data kan rekonstrueres etter sletting. Signert runtime-/eierskapskontroll beholdes.

## Teststatus
- Målrettet Node: 33 bestått, 0 feilet, 0 hoppet over.
- Relatert eiendomsregresjon: 46 bestått, 0 feilet, 0 hoppet over.
- Eldre Analytics-regresjon: 1 bestått, 0 feilet, 39 hoppet over. Manglende signerte modulfixtures.
- Fire Chromium-skript bestått, med simulert IPC. Ny cachetest dekker fanebytte, side/søk/valg, ut/inn, sperre/recheck, feil og serverbytte, null feed-sync. Eldre tomkøtest justert for gjeldende kategori-spesifikke tekst; original bevart.
- Full aktiv testkjøring med MAL .95 startet, men tidsgrense 45 s (exit 124); delvis logg, ikke fullverifisert. Tidligere testavviksregister videreføres, ikke et nytt fullstendig resultat. Inventar validert: 269 Node-filer, 154 nettleserskript, 42 andre filer.
- Faktisk Windows/Electron, full Analytics-reinstallasjon med signert modul, komplett nyinstallasjon på webhotellet, og full publisering av 431 boliger med DOM/cURL/XMLReader er ikke verifisert. Ingen påstand om målt RAM/CPU-besparelse eller fullført WP05/WP06.

## Akseptanse
F75–F84, E76–E80. Totalt 84 forbedringspunkter, 80 pipelines, 218 akseptansescenarier. D01–D19 uendret. Alle nye punkter åpne for praktisk godkjenning.

## Praktisk kontroll
Oppdater kun WSET. Åpne New, velg et par rader, gå til Used og tilbake, deretter en annen hovedside og tilbake. Kontroller at tidligere visning beholdes uten ny full innlasting. Ved sperre: noter konkret melding og bruk Kontroller køstatus. Kjør Analytics-serverinstallasjon mot bekreftet tomt servermål; godkjenn reinstallasjon kun hvis gamle statistikkdata ikke skal gjenopprettes. Test deretter begrenset publisering før større gruppe, og kontroller register og offentlig visning. Ikke gjenta uavklart transaksjon.
