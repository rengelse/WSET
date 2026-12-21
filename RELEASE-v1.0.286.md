# WSET v1.0.286 – Production Recovery (testkandidat)
Grunnlag: v1.0.285 og godkjent funksjonsmodell/audit. Ikke produksjonsgodkjent. Ingen endring av boligidentitet, New/Used-kategorier, salgs-/utleieskille eller RedSP solgt/return-regler. Ingen nye funksjoner utenfor korrigeringsområdet.

## Endringer og gjenværende avvik
- F01 delvis: manuell/lokal leverandørnedlasting før skrivelåsen, med validering av kildeversjon før commit. Serverbasert innhenting, automatisk innhenting og enkelte friske registerlesinger deler fremdeles operasjonsbane; full isolasjon ikke godkjent. Felles register-skrivelås beholdt.
- F02 delvis: New/Used-fanebytte under bulkoperasjon med eksisterende visningssnapshot; publisert register åpnes som lesemodus. Ingen samtidige, ukontrollerte registermutasjoner. Enkelthandlinger kan fortsatt begrense fanebytte.
- F03 delvis: eksisterende renderer-tidsgrense og eksplisitt retry beholdt; transportavbrudd og endelig frigjøring av alle bakgrunnsoperasjoner ikke verifisert.
- F04 lokalt bestått: bekreftet publisering adskilt fra mislykket etterkontroll; bekreftede rader fjernes fra køvisningen, eksplisitt kontroll selv ved tom kø, ingen automatisk replay. Resultat knyttet til opprinnelig kategori/prosjekt.
- F05 lokalt bestått med separat PHP-patch: kjente private mapper opprettes med 0700, symlink/ugyldig/ikke skrivbar mappe avvises. Gyldig eksisterende privat base er påkrevd. Ikke live-testet.
- F06 åpen: faktisk offentlig MAL-12 katalogmotor mangler; obligatorisk verifikasjon av offentlig katalog er ikke rettet/testet.
- F07 åpen: komplett feed må dokumenteres før automatiske solgtbeslutninger; ingen endring av leverandørregler eller eksisterende volumvern.
- Deaktiverte kilder utelates også fra samlet kølesing. Ingen ny leverandørinnhenting ved ordinært fanebytte.

## Testbevis
26 målrettede Node-testfiler: 199 tester, 195 bestått, 0 feil, 4 SKIP (3 reelle RedSP-data, 1 MAL-runtimepakke). Sammenlignbar baseline 196 tester: 188 bestått, 4 feil, 4 SKIP. Fire eldre testforventninger er revidert mot godkjent modell (deaktivert kilde, tidsavgrenset wrapper, ingen serverkontakt med deaktiverte kilder). Ingen test fjernet; tre nye tester. Åtte Chromium-skript med mock IPC består, inkludert 2 nye skript. PHP: 11 isolerte kontroller, kjørt som ikke-root, og syntakskontroll. Rålogger i recovery/V286. Full app-regresjon, komplett PHP/XML-publisering, faktisk offentlig katalog og ressursmåling på Alwaysdata er ikke gjennomført; lokal PHP mangler DOM/XMLReader/cURL.

## Installasjon og aksept
FULL SOURCE eller UPDATE fra eksakt v1.0.285. Separat PHP-patch krever kontroll av nåværende filhash og test på staging med eksisterende serverstruktur; ikke rør boligdata, config, journaler eller eksisterende katalog. Ingen full nettstedpublisering. Stans skrivende jobber og ta backup før installasjon; avstem eventuelle uavklarte transaksjoner før nye skrivinger. Ikke bruk som produksjonsgodkjent pakke.
Før endelig godkjenning: korriger gjenværende operasjonsisolasjon og F06/F07; kjør full New/Used/egne annonser/leverandørlivssyklus, RedSP komplett/ufullstendig/return, faktiske publiseringer 1/10/100/431/500, kontroll av register, offentlig katalog, kø, duplikater, avbrudd, recovery, samtidighet og minne/tid på staging og kontrollert produksjonsaksept. Ikke blind retry. Ingen tilgang til Alwaysdata i testmiljøet.
