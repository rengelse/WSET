# WSET v1.0.186 – Universal Post-Publication Automation

Based on v1.0.185. Adds the opt-in signed `server.post-publication` capability to existing private provisioning contract, invokes it only following committed managed website transfers, reuses the approved SFTP/PHP broker and private vault, reports sanitized outcomes and retains existing publication behavior for modules without the capability. Confirmation identifies the actions and origin. No changes to SEO module v0.3.0, Analytics, Security, MAL-12, project storage or program allowlist. Existing domain comes from project information; FTP host is not assumed to be the domain. Unknown results are not automatically retried within a publication.

Verification (Linux, Node 22.16.0):
- 29/29 targeted private provisioning, managed publication and SEO contract tests; includes four new tests and a signed fixture with actual approved module import and simulated PHP transport.
- 25/25 packaging tests, supplying actual MAL-12 v1.0.62 external fixture. Source inventory / builder config checked.
- Additional regressions: 15 passed, 16 skipped for unavailable optional external fixtures, zero failures.
- Actual SEO v0.3.0, Analytics v1.5.7, Security v1.8.0 and MAL-12 v1.0.62 offline integration: 84 SEO static pages, 609 validated asset references, 314 transfer plan rows. Publish/Backup/restore passed. No automatic action declared by SEO v0.3.0, as intended. Test-only map renderer placeholders do not represent a real production build.
- No real SSH/webhotel or search provider requests; Windows NSIS build not run. Local Node version below package engine minimum. Full cross-template compatibility not tested.

See UNIVERSAL-POST-PUBLICATION-v1.0.186.md for limitations and module author instructions.
