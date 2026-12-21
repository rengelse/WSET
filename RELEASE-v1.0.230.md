# WSET v1.0.230 – Project Module Administration & Granular User Permissions

## Oppgradering (før WSET startes)
1. Importer `WSET-Program-Manifest.json` i License & Product Manager v1.8.1. ULS v1.0.1 støtter rettighetene uten programendring.
2. Behold eksisterende `project.manage` (grunnrettighet til tildelte prosjekter). Tildel `project.admin` til prosjektadministrator og de nye innholds-/konfigurasjonsrettighetene etter behov. Nye rettigheter er ikke automatisk tildelt eksisterende kontotyper. Brukere uten de nye rettighetene får låste funksjoner. Tildel også eksisterende publiserings-/FTP-/nettstedsrettigheter etter behov.
3. Sørg for at begge kontoer er tildelt samme distribuerte prosjekt og at brukere som skal benytte en modul har modulpakken tildelt (via firmaets lisens eller individuell tildeling). Analytics-lesing trenger både `website-analytics` og `analytics.read` (eller modulkonfigurasjonsrettigheten).
4. På en PC med eldre lokalt arbeidsområde: logg først inn med den opprinnelige kontoeieren, som må ha `project.admin`, og godkjenn overgangen fra kontoeierskap til firmaeierskap. Arbeidsområde fra andre firma avvises. Ta sikkerhetskopi før oppgradering. Lokal, ikke-distribuert prosjektmappe krever fremdeles nettstedstilgang. 
5. Installer ny WSET og synkroniser/forny lisensen. For å distribuere installer: bygg med eksisterende dokumenterte Windows-prosess. 

## Prinsipper
- Prosjektets lagrede modulstatus, innstillinger og referanser endres ikke lenger som følge av en brukers modul- eller lisenssynkronisering. Modulaktivering skjer eksplisitt gjennom autoriserte prosjektinnstillinger.
- Signerte modulpakker lastes fortsatt ned og kontrolleres per konto. En modulkonfigurasjonsrettighet alene gir ikke tilgang til en utildelt pakke. Ved full generering må nødvendige aktive modulpakker være tilgjengelige; installert serverruntime endres ikke ved brukerbytte.
- Innholdsrettigheter `properties.edit`, `furniture.edit`, `media.edit`; separat `project.admin`, `contact.configure`, `feeds.configure`, `analytics.read`, `modules.manage`; `module.<id>.configure` for hver av de åtte modulene i manifestet. `modules.manage` og relevant konfigurering kreves for moduldistribusjon til server. Enkelte eksisterende prosjektadministrative handlinger krever også nettstedstilgang. Eksisterende PIN, prosjekt- og publiseringsrettigheter beholdes.
- Synlige låste menypunkter. Analytics-lesing gir ikke endring av analysekonfigurasjon eller sletting av søkeord/markører. Rapporter kan genereres uten å overskrive delte rapportpreferanser.
- Arbeidsområde er bundet til betrodd lisensserver/signaturnøkkel og firma-ID. Den enkelte kontos prosjekttildelinger kontrolleres fortsatt; dette er ikke et felles nettverksfilsystem eller ny synkronisering mellom PC-er.
- Serverbaserte bakgrunnsfunksjoner er ikke endret. Lokale jobber forutsetter fortsatt nødvendige tilkoblinger og gyldig sesjon. FTP-administrasjon er en vid rettighet som bør begrenses til administratorer; rå serverfiler og lokal filsystemtilgang er ikke en sikkerhetssandkasse.

## Verifikasjon
Se TESTRESULTATER-v1.0.230.md. Produksjonsserver og fysisk Windows-installasjon er ikke testet. Ingen endring av lisensserverkontrakten, og ingen ny prosjektbasert server-entitlement: prosjektets modulkonfigurasjon lagres lokalt som tidligere. 
