# WSET v1.0.221 – Automatic Project Deployment & Core Function Restoration

Basert på WSET v1.0.220. Server: License & Product Manager v1.7.4, uendret.

- Synkronisering etter signert lisenspolicy, samt felles manuell synkronisering i brukermeny og modulsiden. Lokal oppstart og innlogging er ikke avhengig av en tilgjengelig server innenfor gyldig offline-lisens.
- Modul- og maldistribusjon, automatisk installasjon, modulstatus og feilmeldinger.
- Tildelte prosjektpakker installeres via eksisterende prosjektimportmotor, uten krav om separat maltildeling. Ny versjon av en installert pakke varsles uten å overskrive lokalt prosjekt. Tilbakekalling fjerner tilgangen, ikke filene.
- Prosjekteksport og nedlasting av originalpakke styres av project.export. Dette er applikasjonstilgang, ikke absolutt kopieringsvern for filer lagret lokalt.
- XML & eiendomsfeeder er en innebygd funksjon under prosjektadministrasjon, ikke ekstern modul. De tre dupliserte prosjektknappene på Oversikt fjernes.

## Oppdatering
Ta sikkerhetskopi av eksisterende arbeidsområde. Importer WSET-Program-Manifest.json i LPM. Kontroller kontotypenes effektive rettigheter, inkludert project.manage, website.edit og eventuelt project.export. Eksisterende rettighetsmatrise bevares ved import; en gammel xml-feed-import-modulregistrering kan bli stående på serveren, men ignoreres i WSET. Tildel prosjekt eller mal og ønskede moduler under kunden. Bygg med npm install og npm run dist. Logg inn og velg Synkroniser nå for umiddelbar oppdatering.

## Avgrensninger
FTP-legitimasjon distribueres ikke gjennom prosjektpakken. Sikker oppsett av begrenset FTP-tilgang for driftsbrukere og reell serverpublisering er ikke verifisert. Ingen automatisk sammenslåing av nye prosjektpakker med lokale endringer eller flerbrukersynkronisering av prosjektfiler. Eksisterende programoppdateringsmekanisme beholdes. Windows/NSIS og originale kommersielle pakker er ikke testet i denne leveransen.
