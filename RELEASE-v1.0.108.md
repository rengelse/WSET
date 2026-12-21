# WSET v1.0.108 – Settings Workspace Refinement

Based on v1.0.107. Approved scope: grouped settings navigation, Logo og identitet and contact/SMTP layout only.

- Settings categories grouped into Virksomhet, Nettsted, Funksjoner and dynamically discovered Moduler. Empty module group omitted.
- Settings-specific branding renderer: radio selection of existing logo mode, combined light/dark logo preview and media controls, explicit fallback status, favicon browser-tab preview. Existing media picker and media assign/clear commands reused. Shared brandInspector in Rediger nettsted unchanged.
- SMTP endpoint fields grouped, credentials and test actions visually separated, publishing/security details expandable. Existing secure password store, SMTP IPC, provider-neutral fields and test commands unchanged.
- Scoped CSS; remaining category bodies unchanged. No new package dependencies or data fields.

Validation: full Node suite 566 passed, 0 failed, 159 skipped (before the final CSS-only spacing adjustment); Chromium settings test passed after final adjustment at 1500, 1200 and 1040 px. Real editor core commands; mocked IPC, media transport, module data, SMTP password and test operations. Live SMTP and Windows/Electron not exercised. Screenshots use illustrative test logos, fake server details and module fixtures.
