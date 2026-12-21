# WSET v1.0.232 – Property Register Reconnection & Multi-PC Access

## Bruk

1. Åpne det tildelte prosjektet og behold eksisterende SFTP-serverprofil.
2. Gå til Innstillinger → XML & eiendomsfeeder.
3. Velg Koble til eksisterende eiendomsregister og bekreft det verifiserte servermålet.
4. Velg Kontroller servertilkobling. Åpne Eiendommer som normalt.

Ved bytte av PC må serverprofilen være konfigurert og tilkoblingen godkjennes lokalt med eksisterende rettighet til å konfigurere feeder. Ordinær boligadministrasjon krever fortsatt eksisterende boligrettighet (properties.edit). Ingen ny lisensrettighet.

## Sikkerhet og avgrensning

- Gjenoppretting verifiserer SFTP-mål, kontomappe, webrot og eksisterende servermanifest. Koblingen huskes lokalt og kontrolleres ved senere bruk.
- Publiseringsmanifestet og eksisterende registerdata endres ikke av gjenoppretting. Full nettstedspublisering beholder opprinnelig sikkerhetskontroll.
- Endrer ikke prosjektets lokale ID, eksport/import eller eierskapsmodell.
- Foreldede boligredigeringer avvises. Køoperasjoner bindes til verifisert register.
- Installer / reparer eiendomsregister kan opprette manglende private registermapper etter kontroll og bekreftelse. Den erstatter ikke PHP-runtime eller full førstegangsinstallasjon av nettstedet. Eksisterende HTTPS-feedadministrasjon og eventuelle API-nøkler håndteres fortsatt separat.
- Serverprofil, Eiendommer-UI og Analytics beholdes. Korrigert SEO-manifest fra v1.0.231 er inkludert uendret. Ingen ny manifestimport er nødvendig dersom dette allerede er importert.

## Bygg

Bruk eksisterende WSET-byggeprosedyre og samme produksjonskonfigurasjon som før. Se README.md. Produksjonsbygg krever eksisterende produksjonslisens-URL og offentlig signeringsnøkkel. Ingen endring i License Manager eller License Server.
