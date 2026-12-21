# WSET v1.0.292 – Property Workspace & Native Website Integration

DEVELOPMENT CANDIDATE – ikke installasjonsgodkjent. Krever Property Service 0.4.5, som ikke er aktivert eller verifisert mot live MariaDB. Ikke erstatt fungerende 0.4.4.

## Implementert
- Nye boliger / Brukte boliger / inaktiv Utleieboliger. Original CSS uendret.
- Serverbasert køutvalg uavhengig av paginering, filtre og revisjoner; ekskludering og tømming. Kun valgbare oppføringer, ikke sperrede. Over 12 MiB utvalgsrespons gir eksplisitt feil, ingen stille avkorting. Eksisterende publiseringsplaner/reject-batcher benyttes (ikke én atomisk handling for alle leverandører).
- Permanent leverandørsletting med behold/slett boliger, forhåndstelling, bekreftelse, revisjon, transaksjon og worker-lås. Valget slett omfatter også boliger koblet til andre leverandører, med uttrykkelig varsel. Behold beholder boliginnhold og media, kobling til slettet feed fjernes; opphavsmarkering beholdes. Feed- og jobbhistorikk slettes; operasjonskvitteringer og eventuelle private stagingfiler beholdes. Reell sletting, delte mediereferanser, samtidighet og utrulling må verifiseres på isolerte testoppføringer.
- Native MAL-12 v1.0.96 arkivkontrakt godtar eksakte runtime-filer uten XML-repository; beskytter app/property-service og storage/property-service. Ingen omgåelse av legacy gate for direkte nettstedpublisering. Full build/eksport, direkte FTP, eierskapsgjenoppretting, preview og skjult eiendomsmodul ikke verifisert. Native konfigurasjon uten eiendomsruter avvises foreløpig. MAL-12 template er uendret.

## Kontroller
47 Node bestått, 10 hoppet over (se logg), 46 nettleserkontroller bestått med simulerte API-data. Original v1.0.286 CSS identisk. Server: 21 nye PHP-enhetskontroller, 35 offentlige projeksjonskontroller, syntaks. Ingen live DB- eller Windows/Electron-test.

## Neste verifikasjon
Serverkandidaten inneholder kun utviklingsruntime og skrivebeskyttet preflight. Ingen aktiv oppgraderingskommando. Ikke installer WSET ennå. Først reell read preflight mot faktisk 0.4.4, deretter isolert skriveverifikasjon og godkjent oppgraderingspakke.
