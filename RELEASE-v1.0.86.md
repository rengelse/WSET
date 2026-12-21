# WSET v1.0.86 – Publication Entry-Point Reliability

## Formål

Retter eksportfeilen `Eksport mangler publiserbar side: no/mobler-interior/index.html` og fjerner dobbel indeksfil for dynamiske møbelsider. Ingen endringer i nettsidemalene, nettstedets CSS/design, dataarkitektur, FTP-profil eller UI-funksjonalitet.

## Rettelser

- Den ferdige møbelsiden har **bare** `<språk>/<møbel-slug>/index.php`. En `index.html`-videresending genereres ikke lenger. `pakke.php` viser den enkelte pakken.
- Dersom en aktiv møbelside mangler statisk HTML fra malbygget, bygger WSET et **midlertidig** sideutgangspunkt fra den aktuelle malens ferdig genererte språkforside. Hovedinnholdet kommer fra WSETs eksisterende møbelvisning. Midlertidig HTML eksisterer bare under bygging og fjernes fra publiseringsarkivet.
- Den genererte fallback-siden får egne stil- og skriptreferanser, tittel, beskrivelse, aktive navigasjonstilstander og språklenker for møbelsiden.
- Manglende nødvendig forside, CSS, JavaScript eller ugyldig HTML avvises eksplisitt i stedet for å publisere en tom/falsk side.
- Sluttvalidering avviser dobbel `index.html`/`index.php` i samme møbelrute, bekrefter PHP-rutene og oppdaterer alle fil-hasher i eksportmanifestet.
- Eksisterende oppdeling mellom offentlige sider og private pakker/bilder under `storage/imports/Interior/Furniture/` er uendret.

## Tester

- Hele WSET-testpakken: **702 tester**, **547 bestått**, **0 feilet**, **155 hoppet over**.
- Målrettede nye regresjonstester: manglende møbelside, to språk, aktiv/inaktiv side, manglende ressurs, idempotent generering, dobbel index, publiseringsmanifest og PHP-syntaks.
- Integrasjonsmatrise mot kildekoden i **MAL-01 til MAL-11**: faktisk malrenderer for tre aktive språk per mal, 33 dynamiske `index.php`-ruter, 0 publiserte `index.html` for møbelsidene, og PHP 8.4-syntaks godkjent.
- Source inventory for Windows-distribusjon bestått.

## Ikke bekreftet / lanseringskontroller

Dette er en **kildekodeverifisert rettelse**, ikke garanti for at hele WSET er feilfri. Ingen produksjonsbygg fra Astro med reelle installerte `node_modules` for alle 11 malene er kjørt i denne runden, og faktisk Electron Windows-installasjon, end-to-end kjøring via brukergrensesnittet, FTP/SFTP mot webhotell, PHP/URL-ruting på valgt webserver og SMTP-levering er ikke verifisert.

Den tidligere implementerte `noindex,nofollow`-policyen i nettsidemalene er **ikke endret**. Den må gjennomgås før nettsiden offentlig lanseres, slik WSET allerede varsler i UI. Det bør også kontrolleres at webhotellet er konfigurert til å åpne `index.php` automatisk i PHP-baserte kataloger.
