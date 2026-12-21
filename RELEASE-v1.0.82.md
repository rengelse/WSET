# WSET v1.0.82 – Eiendommer og Møbelpakker uten kundevelgere

## Rettelse

- Fjernet ekstra menyvalg «Innholdsregistre», «Kunderegister»-velger og opprettelsesdialog.
- De eksisterende sidene «Eiendommer» og «Møbelpakker» åpner ett lokalt arbeidsområde når ingen nettside er valgt.
- Beholdt data og bilder separat fra nettsideprosjekter; ingen automatisk kopiering, sletting eller migrering.
- FTP/SFTP og selektiv møbelpublisering fra v1.0.81 er uendret.
- Ingen ny «Kunder»-modul introduseres.

## Ytterligere opprydding

- Fjernet kundeinput i «Opprett nettsted» og «Mine nettsteder» (prosjektdetaljer, kort og søk).
- Prosjektgodkjenning er nå generell intern «Godkjenning», ikke «Kundegodkjenning».
- Lagrings-API-et åpner kun WSETs ett lokale innholdsområde; opprettelse/liste av separate registre er ikke eksponert eller støttet.
- Eksisterende nettsidemalinnhold som omtaler besøkende, kontaktskjema og omtaler er uendret. Dette er innhold på nettsider, ikke kundeadministrasjon.

## Datavern

- Lokal innholdslagring fra v1.0.81 beholdes under `Registries/standard/`. Dette er bare en intern lagringssti, ingen menyside.
- Eventuelle tidligere opprettede ikke-standard registre i `Registries/` blir liggende urørt. De blir ikke slått sammen automatisk, fordi det kunne overskrevet data.
- Prosjektene under `Projects/` og historiske `project/website.json` beholdes. Ingen automatisk kobling mellom nettsted og lokalt innhold er innført.

## Avgrensning

Reell FTP/SFTP-overføring mot nettstedets hosting og Windows-distribusjon er ikke verifisert mot faktisk miljø.
