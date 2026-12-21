# WSET v1.0.340 – UI Improvement & Settings Consolidation

Baseline: v1.0.339. Client UI only. Approved scope:
- Bedriftsprofil: remove Dekningsområde and Google-vurderinger from the settings view, integrate existing contact fields, remove separate Contact navigation. Existing saved fields remain intact. Social fields use the existing responsive grid. Remove the ARBEIDSOMRÅDE eyebrow.
- Logo og identitet: existing Logovisning and Favicon panels share a responsive 50/50 row; the three existing logo variants span the full width below. Existing media actions and modes are unchanged.
- Juridisk og personvern: place the two existing switches in the common two-column grid; keep document fields, translations and preview.
- SEO og metadata: remove separate Settings navigation, retain metadata and editor functionality. The Overview SEO shortcut opens Rediger nettsted; contact shortcuts open Bedriftsprofil. SEO module expansion is deferred.
- Both feed categories: remove duplicated Servertilkobling card on Synkronisering, merge existing source and scheduling controls into one card beside Automatiske oppdateringer, right-align the existing Synkroniser nå action. No new automation, provider choices or schedules. History retains its four columns and server cursor paging (25 jobs), uses common register table and footer/pagination classes with status colors. Incoming feed controls remain unchanged.
- Globalt utseende, Topptekst og bunntekst, Kontaktskjema layout and modules remain unchanged as agreed. No backend, API, IPC, database or server runtime changes. No new stylesheet.

## Verification
Two targeted Chromium scenarios passed with controlled fixture data/IPC: actual WSET settings shell/navigation and responsive identity panels; feed configuration autosave, category isolation, sync layout, history status and pagination. Syntax and test inventory checks passed. Targeted Node suite: 17 passed, 7 failed, same seven failures in unmodified v1.0.339 (four missing native MAL-12 fixtures; three older property settings handler tests). Older browser tests that expect the removed Settings routes were not rerun and will need updated expectations. No full regression, Windows Electron or live server test. Node v22.16.0 is below package engine requirement. Visual test data is not production data. No server update required.
