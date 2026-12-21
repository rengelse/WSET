# WSET v1.0.40 – AI Analytics Integration

## Improvements
- Added approved Website Analytics v1.2.0 compatibility and project-specific AI analytics activation.
- Kept Website Analytics as the module, Statistikk as the workspace, and AI-analyse as a conditional category.
- Split the statistics workspace into Overview, Traffic, Properties, Areas, Search Analysis and AI Analysis.
- Added a server-derived optional analytics adapter to the approved Smart Assistant v2.0.0 runtime during generation, without changing the distributed assistant or templates.
- Added renewed consent, server-side session/CSRF verification, and fail-closed collection guards.
- Added separate AI report synchronization and persistent SQLite cache, topic/outcome and response-time distributions, knowledge gaps and supported real estate preferences and recommendation rankings.
- Preserved prior traffic and property reports, protected private runtime storage, and retained existing publication restrictions.
- Missing provider token/cost data remains unavailable rather than zero.

## Verification
- Full regression: 463 tests, 447 passed, 0 failed, 16 skipped.
- Seven local PHP HTTP session and consent endpoint checks passed using actual deployed PHP and simulated HTTPS/cookie transport (no live TLS or database).
- All 177 installation manifest paths verified.
- Four targeted AI integration tests passed, including actual module import, payload integrity, PHP syntax and guard tests, separate report cache, actual Nordic offline export with both modules, ON/OFF, publication planning and restore.
- 24 previous targeted integration and compatibility tests passed.
- Chromium category navigation, renewed consent, withdrawal, cache fallback and responsive layout passed using simulated network/session transport.
- All 146 designer JavaScript sources passed syntax checking.
- Windows/Electron, real PHP PDO SQLite/MySQL, real HTTPS hosting, full Astro production builds and actual production assistant-to-database event transport are not verified.

## Upgrade
See ANALYTICS-AI-v1.md. Preserve existing server database, identity and credentials. The private server configuration must be updated explicitly. No new website template or Smart Assistant ZIP is required. Use the previously delivered Analytics v1.2.0 MODULE ZIP.
