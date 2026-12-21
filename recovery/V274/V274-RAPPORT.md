# WSET v1.0.274 – Final Regression Recovery & Integration Verification

Status: verifikasjonskandidat, ikke stabil produksjonsgodkjenning. Basis WSET v1.0.273, MAL-12 v1.0.91. Ingen ny funksjonalitet eller produksjonslogikk; versjonsnummer, testfiler og auditdokumentasjon endret.

## Testresultater
Linux, Node v22.16.0 (under minstekrav). Standard testkjøring: 1638 registrerte tester, 1286 bestått, 82 feilet, 270 hoppet over. v273: 1635 totalt, 1275/94/266. Totaltallet er ikke direkte sammenlignbart: to tidligere importfeil på filnivå erstattes av gjeldende rendererkrav, og en tidligere Analytics-filoppstartsfeil erstattes av fire eksplisitt hoppede tester. Ingen skip regnes som bestått. Se full-274.log, JSONL og TESTAVVIK-274.csv. Målrettet IPC/boligtest: 93 bestått, 0 feilet, 1 skip. Separat renderer/Analytics-test: 2 bestått, 0 feilet, 4 skip.

## Testopprydding
- To testfiler med utfaset Core-renderer er arkivert byte-for-byte i recovery/V274/retired-tests og aktive testfiler tester nå avvisning av den gamle kontrakten. Gjeldende native renderer dekkes også av eksisterende universal-template-v117 og unified-rendering-v1.0.138. Historiske malspesifikke visninger er ikke verifisert.
- Oppdatert testharness for faktisk handlerutdrag for publisering/Analytics, med nødvendige host-dobler og eksplisitt godkjenning av kodekjøring. Ingen produksjonsendring.
- Analytics 1.5.7: fire tester med signerte fixtures er ikke kjørt fordi de originale ZIP-ene mangler. Oppstartsfeil ved path.basename(undefined) korrigert. Dette er ikke fire beståtte tester.
- D12: New/Used permanente salgskategorier, ingen overgang til utleie; fremtidig utleiedel separat. Opprinnelig overgangstest arkivert, gjeldende restriksjon og eksplisitt gjenoppretting beholdt og testet. Ikke relevant er ikke bestått.
- Øvrige API-importfeil er ikke automatisk fjernet: flere filer inneholder blandede krav om gyldig funksjonalitet, sikkerhet, data eller modulkontrakter. Disse må splittes eller revideres separat. Manglende historiske fixtures, moduler, reell Windows/Electron, PHP XML/cURL og støttet Node-versjon gjenstår. Ingen auditpunkt lukkes kun på grunnlag av denne kjøringen.

## Leveranse
FULL og UPDATE. Uendret MAL-12/PHP v1.0.91. Ingen ny PHP-patch. 53 forbedringspunkter, 58 pipelines, 168 akseptanser. Ingen automatisk migrering mellom New/Used eller salg/utleie. Full verifikasjon fortsatt åpen.
