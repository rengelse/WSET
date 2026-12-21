# WSET v1.0.350 / MAL-12 v1.0.99 — WP03 Furniture Translation Integration

Baseline: WSET v1.0.349 WP02 and MAL-12 v1.0.98 WP02, supplied complete source archives. Translation Engine v1.0.1 unchanged. Candidate: targeted regression verification, not full runtime acceptance.

## Changes

- WP01 furniture, product, toolbar and room presentation fields now resolve their existing registry keys through MAL's WP02 uiLabels helper and published cbpm-ui-messages. The registry has 680 Norwegian source keys (previously 669). All existing values in both catalogues are unchanged.
- Four enquiry texts and seven user-visible catalogue/fragment error texts were missing from WP01; now use the existing site.i18n.ui registry. Reuse ui.furniture.property and shared close key. New source values use Norwegian and the existing English/Spanish defaults, other language translations use the ordinary existing workflow.
- Original local text tables are retained only as compatibility fallbacks. Existing language validation, translation engine, manual translations, draft/publish validation, content records, styles, layout, security checks, media paths and schema are unchanged.
- Native preview, static generation and independently generated furniture fragments share the same native renderer. PHP response error texts are generated as encoded plain text when the website is built. No network translation or new runtime translation service.
- Published fragments are snapshots. Existing private fragments must be regenerated through the existing transfer workflow after translations change. Website-only rebuild does not replace furniture package content.
- No changes to property runtime PHP hashes, rental, or unrelated app UI.

## Scope / known baseline limitations

The WP02 source still has two separate furniture publication paths: the existing private HTML fragment publication flow and Furniture Service's DB public projection. The MAL PHP display reads the private fragments, not that database API. The legacy contact prefill requests /api/furniture-packages.json, which the current template publication explicitly does not generate. WP03 translates the existing contact status and prefill strings, but does not introduce endpoints, reconnect the database or claim live contact operation. Resolve those architecture issues explicitly in a separate corrective task; do not reintroduce a public catalogue file as a shortcut.

Content fields (title, description, options, FAQ, room/product text, supplier names) remain manually managed through existing content editor, not translated at runtime. General UI, metadata fallbacks and provider data are outside this work package.

## Deployment

1. Update WSET using the full source archive; retain current project and database backup.
2. Import MAL-12 v1.0.99 and explicitly update the active project's template.
3. Open Språk, select each website language and run Oversett manglende, preserving existing manual translations.
4. Regenerate and publish the website with the current template.
5. Regenerate/transfer published furniture package fragments for all affected languages using the established independent transfer. Do not delete published DB records or private media to update translations.

## Verification

Five new tests passed (3 MAL, 2 WSET). Final targeted run: 136 total, 122 passed, 6 failed, 8 skipped. All six failures reproduced on unchanged WP02 sources: five require unavailable PHP CLI and one is a pre-existing property static assertion mismatch. See qa-logs/wp03 and WP03-TESTRESULTATER.txt. No full Astro/Electron build, browser interaction, live translation, PHP lint, database or Alwaysdata deployment performed. Full release-wide acceptance remains open.

Next planned audit step: WP04 Rental Translation Integration, after operational validation of WP03.
