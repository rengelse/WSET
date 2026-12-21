# WSET v1.0.349 / MAL-12 v1.0.98 – WP02 Property Translation Integration

Baseline: WP01 WSET v1.0.348 and MAL-12 v1.0.97. Translation Engine v1.0.1 unchanged.

- Existing site.i18n.ui registry: 629 to 669 source keys, existing keys/values preserved, eight previously supplied locale values reused. No new translation engine, parallel registry or online translation at runtime.
- MAL property presentation uses existing project UI messages in preview, home search/cards, detail, new development, map and catalogue. Browser uses existing cbpm-ui-messages; private PHP localization reads generated assets/i18n/{locale}.json. Existing local labels remain fallback; missing translations still require the existing language workflow.
- Existing canonical provider types, features, filters and data are not rewritten. Known feature/type labels are resolved from project translations; unknown provider terms are retained. Dynamic title/description language selection is excluded (WP06). No design, furniture, rental or database schema changes. Some shared labels are reused from WP01 mappings.
- WSET strict native runtime hash validation now accepts two complete approved profiles (previous and WP02); mixed/tampered runtime remains rejected. Each profile has 16 exact approved analytics/consent transformation variants.

## Tests executed
- MAL targeted regression suite: 23 tests, 21 passed, 2 skipped, 0 failed.
- New MAL WP02 tests: 2 passed; actual preview rendering, mixed provider feature labels, actual structured language export and PHP reading/projecting the data.
- WSET translation registry and native runtime suite against WP02 MAL: 8 passed, including exact host transforms.
- WSET native runtime suite against previous WP01 MAL: 4 passed.
- Total executions: 37 tests, 35 passed, 2 skipped, 0 failed. Skips: optional PHP DOM-dependent fixtures (see logs). Native Property Service database, browser interaction, live Ollama, Windows install and Alwaysdata publication not run. Test environment Node 22.16.0 and PHP 8.4.24; production Node requirement is higher.

## Deployment
Update WSET and import MAL-12 v1.0.98, open existing project, use Språk > Oversett manglende and publish with updated template. The updated runtime is required for the public PHP changes; merely translating the project does not update the deployed PHP. Existing Property Service is not replaced.

Remaining: WP03 furniture, WP04 rentals, WP05 general UI, WP06 dynamic content localization, WP07 full preview/publication parity, WP08 full regression. WP02 is scoped to the identified property presentation paths; this is not a proof that every possible provider-specific term or browser state is translated.
