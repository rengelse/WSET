# WSET v1.0.244 – Production Export Integrity

- Website exports exclude managed sales XML, images, development metadata and private register state; PHP runtime and empty deployment scaffolding remain. The same boundary is applied to generated ZIPs, Publish extraction and direct website publication planning.
- Manual FTP transfer skips protected property paths in all modes with an explanatory non-retryable status. Rename/delete protections remain. Test artifacts in Publish are skipped. No server cleanup or customer-data deletion is performed.
- MAL-12 v1.0.77 removes the three XML test fixtures and the 15-listing preview JSON. No synthetic listing fallback. Existing standard services, reviews, team, ordinary design and furniture assets remain. Legacy project data outside template-owned sources is not automatically deleted.
- Program manifest, module IDs, permissions, Password Vault, Analytics, rental implementation and license administration unchanged.

## Verification
- WSET selected suite: 94 tests, 82 passed, 12 skipped, 0 failed. Separate legacy rc45 test cannot load missing legacyTemplateDescriptor export (also absent in v1.0.243); not counted in selected suite.
- MAL scripts: 213 tests, 211 passed, 2 skipped, 0 failed. Template source contract PASS.
- Real folder template library: versions 1.0.75/76/77 detected together, no issues; licensed filter and update detection passed. Actual template package CRC passed.
- Manual ZIP builder tested with minimal staged public files and injected local XML, image and development metadata; private export contains runtime, no local listing data.
- No full Astro/npm production build, native Windows install or live webhotel publication was performed. Existing server contents and exact original offending file not inspected. Install v1.0.244, update existing project to MAL-12 v1.0.77, regenerate Publish, verify before upload.
