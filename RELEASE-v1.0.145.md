# WSET v1.0.145 – Consent Preview Recovery Hotfix

Base: v1.0.144. Narrow preview correction; no template, module, contract or website-design change.

## Reproduction
Actual MAL-12 v1.0.58, signed Privacy & Cookie Consent v1.3.2 (handover archive), approved publisher and preview grant. Native renderer source executed using a separate Node VM test executor, not production QuickJS. Standard home page, including the section visibility shown in the supplied screenshot, returns HTTP 200 with or without the module. Change `site.services[0].title.no` to `Vedlikehold "bolig"`. This is accepted project data. MAL-12 `src/lib/render-site.mjs:85` emits the localized title directly into the `aria-label` attribute without HTML attribute escaping. With consent enabled, WSET v1.0.144 performs strict full-document tokenization as part of head injection, throws `Ugyldig HTML-attributt i a` and responds HTTP 500 / `Kunne ikke vise denne siden.`. With consent disabled, the preview returns HTTP 200. This reproduces the reported symptom, but the exact active customer project and newly offered module ZIP were not available, so the precise cause in that project is unconfirmed.

## Changes
- `designer/core/publication-markup.mjs`: add optional stop-after-head tokenization; default still strict whole-document parsing.
- `designer/core/universal-website-assets.mjs`: select head-only scanning for preview explicitly; full publication unchanged; strict checks of actual head (resource kind, active state, duplicates, base href) remain in effect.
- `designer/core/preview-server.mjs`: use preview head insertion, resolve relative addresses using actual request path, never silently omit tags on invalid/missing head; report a bounded diagnostic and retain CSP. Does not execute PHP or relax renderer approval.
- `tests/consent-preview-recovery-v1.0.145.test.mjs`: malformed body / valid head, strict invalid head checks, actual signed consent module and MAL-12 preview via temporary module library. Tests actual module resource bytes and disable/enable behavior. Fixture env: WSET_TEST_PCC_PREVIEW_TEMPLATE_ROOT (MAL-12 v1.0.58 extracted), WSET_TEST_PRIVACY_130_ZIP (PCC v1.3.2 ZIP).

## Verification
Targeted tests: 15 passed, 0 failed, 0 skipped. Includes F20–F26 and F03 tests, with their original native/demo fixtures. Actual reproduced case after patch: HTTP 200, consent JS/CSS resources present and byte-identical to approved signed files, settings endpoint HTTP 200, module disabled resources return 404; re-enable returns 200. Head resource validation and full-document strict publication checks unchanged. Full regression run did not finish within tool execution limit; partial log reached test 648. No claim of full regression acceptance. Node v22.16.0 (below declared minimum); no Electron/production QuickJS acceptance.

## Remaining
The MAL-12 unescaped aria-label is a separate real template defect and remains open. Preview can show the rendered page, but the strict publication path will still reject malformed HTML. Correct the template's escaping in a separate reviewed template change; do not relax the publication validator. Verify the actual user's project and current consent module in Windows before declaring the reported incident closed. Other historical audit findings remain open as described in v1.0.144.
