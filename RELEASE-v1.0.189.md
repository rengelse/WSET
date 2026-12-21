# WSET v1.0.189 – Universal Publication Module Configuration & Metadata Contract

This release is intentionally limited to the existing module settings and publication workflow. No new main menu, standalone SEO workspace or separate publishing function. Templates, Analytics and Security packages are unchanged.

## Generic signed manifest capabilities

- `settings[].projectBinding: "publicOrigin"` (text only): resolve the existing project dashboard HTTPS domain, ignoring the previous manually stored value. On generation, synchronize the bound values before the normal project save. On transfer, stale bound values invalidate the previous export. Missing domain fails production generation through the existing origin validation. No server hostname inference.
- `settings[].help` (plain bounded text) and `settings[].switchValues` (two existing select values). Existing modules continue to render as before. The SEO toggle's off value is `preserve`, not a guaranteed noindex policy.
- `settingsLayout.publicationSettings`, `note`, and `setupActions`: compact native settings and collapsed optional private setup, with generation and afterPublish reports shown on the existing publication page for the current ready export. The existing private provision approvals and key storage are unchanged. No executable UI.
- `publish-search-metadata.staticMetadata`: opt-in host-generated WebPage JSON-LD and Open Graph title, type, URL, description and an existing same-origin page image where available. Existing explicit metadata is preserved. No invented organization facts, prices or geography. No arbitrary HTML injection. JSON-LD safely escapes closing script delimiters. Generation checks duplicate/missing descriptions per language and reports counts plus up to 25 affected route examples. Existing canonical/hreflang, sitemap and layout/integrity validations remain in place. This is a local static check, not a live HTTP crawl.
- `publish-search-metadata.crawlerGroups`: signed bounded lists of crawler tokens connected to boolean settings. Existing explicit per-agent blocks are preserved. Robots directives are voluntary, and some services share crawlers. Google-Extended covers some grounding as well as model training; it does not govern Google's normal search. No Google notification via IndexNow.

## Verification

- 5/5 new targeted contract/metadata tests; 22 passed, 3 skipped in existing SEO, furniture, settings, runtime and UI test selection. Native fixture supplied from MAL-12 v1.0.64.
- 24 passed, 1 skipped in packaging test selection; source file inventory verified.
- Actual settings renderer + signed v1.1.0 manifest in Chromium with mocked IPC: typed toggle save, read-only domain, hidden legacy JSON, collapsed integration, responsive layout. No Windows Electron build here.
- Native MAL-12 v1.0.64 staged and rendered locally (test MapLibre placeholders) with SMTP, Analytics v1.5.7, Security v1.8.0 and signed SEO v1.1.0. 84 static pages prepared, 12 excluded, 45 duplicate descriptions in the template test fixture, 609 asset references and 334 transfer rows. Publish/Backup/restore succeeded. Static metadata and crawler rules present in protected output. No live search engine submissions or server transfer.
- PHP provider automation code unchanged from v1.0.0; existing batch limits and SFTP/SSH/PHP requirements remain. Live sitemap responses and real indexing remain unverified. This release does not add continuous server-side notification while WSET is closed. Optional recovery actions remain collapsed in the private setup; the normal workflow does not require separate SEO publishing.

## Install

Build with `npm run dist`, install WSET v1.0.189, then import and select Website SEO v1.1.0. Confirm the existing publisher/backend approval if prompted. Register the intended public HTTPS domain in project information. Set production indexing explicitly only for an intended public site. Generate via the normal Publishing workflow. Local generation never sends IndexNow notifications. Verify on the actual web host before launch.
