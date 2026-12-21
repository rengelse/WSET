# WSET v1.0.284 – Property Mode Independence & Queue Recovery (testkandidat)
Basis: original opplastet WSET v1.0.283 FULL SOURCE. Ingen PHP-endringer, ingen endring av publiseringsprotokoll, tillatelser eller servertransaksjoner.

## Avgrenset rettelse
- En sperret lokal køvisning etter lesefeil kan nå avstemmes på nytt ved gjenåpning, også når serverens cache-stempel er uendret. Ny lesing er ikke en ny publisering. Ukjent publiseringsresultat utløser ikke den nye automatiske gjenåpningsregelen; behold eksisterende avstemming og servervalidering.
- PIN-opplåsing fra Eiendommer beholder aktivt arbeidsområde; øvrige opplåsingsflyter er uendret. Eiendomsrutene er allerede utenfor nettstedets PIN-sperre; lisens og servervalidering beholdes.
- Statuslinje og package.json viser 1.0.284.

## Verifikasjon
Baseline: ny Chromium-test feilet ved gjenåpning etter midlertidig lesefeil og uendret cache-stempel (se baseline-reproduction.log). Korrigert versjon: fire Chromium-skript bestått, inkludert gjenåpning i workspace-locked med simulert IPC/API, eksisterende 431-valgsflyt, usikker commit, New/Existing-isolasjon og gjenbruk av cache. Syv Node-tester bestått. Syntax check av begge endrede JS-filer bestått. UI-testene bruker simulerte serverresponser; ikke faktisk PHP-publisering. Testen av toppmenyens navigasjon er statisk. Windows/Electron, Alwaysdata, full XML/431 publisering og komplett regresjon er ikke verifisert. Ingen garanti for at den observerte sammenhengen mellom PIN-opplåsing og publisering skyldes akkurat denne feilen. Ingen rettelse av aktive serverlesinger som aldri avsluttes i denne kandidaten.

## Installasjon
FULL = komplett kildepakke. UPDATE = filene som er endret/tilføyd relativt til original v1.0.283. Ta kopi av eksisterende WSET-kildemappe, avslutt WSET, erstatt filer på samme relative stier; bygg/start etter eksisterende WSET-prosedyre. Ikke installer dette som PHP-patch. Ikke slett eiendomsdata, journaler eller servercache. Verifiser serverstatus og tidligere publisering før nytt skriveforsøk. Test med driftsmodus aktiv og én bekreftet upublisert bolig. Kontroller register og offentlig katalog; ved fortsatt feil, hent ny PHP-logg og varsel-/operasjonsstatus. Ikke produksjonsgodkjent.
