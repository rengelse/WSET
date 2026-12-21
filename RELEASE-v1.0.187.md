# WSET v1.0.187 – SMTP Analytics Compatibility & Template Activation

Fix for `Kontaktruntime er ikke godkjent for statistikk.` during template activation / publication with SMTP contact and conversion analytics enabled.

The contact endpoint in MAL-12 v1.0.62 and v1.0.63 is identical. The existing legacy Analytics adapter permitted only the previous audited endpoint digest and expected an unconditional SMTP send call. The new audited endpoint returns HTTP 502 if SMTP send returns false. The adapter now explicitly permits its exact SHA-256 digest and inserts the existing consent-gated conversion hook after the failure guard, leaving all contact behavior unchanged. Unknown and already instrumented sources remain rejected. Legacy support is preserved. No template/module changes.

Tests: 36/36 targeted tests; 25/25 packaging tests with MAL-12 v1.0.63; 27/29 template activation tests passed, 2 skipped. Local real-archive integration with SMTP mode enabled, Analytics conversions enabled, MAL-12 v1.0.63, SEO v0.4.0, Analytics v1.5.7 and Security v1.8.0 passed, including PHP lint, manifest, Publish/Backup/restore and transfer planning. Map assets are placeholders in the offline fixture, no real SMTP, Windows NSIS build, live server transfer or search engine submission was tested. Windows UI switch-commit not executed.

Regression: `WSET_TEST_MAL12_ZIP=<zip> node --test tests/contact-analytics-v1.0.187.test.mjs`; `node tests/contact-analytics-v1.0.187-actual-check.mjs <archive-dir>`.
