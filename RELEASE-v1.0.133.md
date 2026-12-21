# WSET 1.0.133 – Universal Module Document Management

Based on 1.0.132. No changes to template files, brand editing, Smart Assistant or other module packages. Compatible with existing universal manifests; Privacy & Cookie Consent 1.3.0 opts into the new declarations. Install this editor before importing that module.

## Universal contract additions
- Optional `projectDefault` on a public text/textarea setting: `businessIdentity` or `businessEmail`. Empty values may be populated from the public business profile only. Nonempty user values remain untouched.
- Optional `projectDocuments` on localized settings: field ID to public global legal-document ID (`legal`, `privacy`, `cookies`, `terms`, `disclaimer`). When a field is blank or an unchanged current stock draft, a nonblank matching-language existing document without unresolved review markers can be reused. This is an editable draft, not a legal certification.
- Optional `previousDefaults` on localized settings: language/field to SHA-256 of exact obsolete shipped text. Only exact matches migrate to the new default. Custom or translated text is not silently replaced. No arbitrary paths, executable editor code, credentials or private configuration are exposed.
- For modules declaring document sources, the host displays a list of configured services (SMTP contact, Analytics, Smart Assistant and other active universal modules). This is not a site-wide audit or proof of actual service behavior. A changed service configuration invalidates the saved review fingerprint.
- The same normalization is used for catalogue, saving, Preview and public packaging. Active site languages remain independent of editor languages. Existing inactive language content is retained, not published.

## Workflow
1. Open the module's Documents tab. Profile data and existing legal text are reused where possible. The stock cookie module draft documents known consent-storage behavior; remaining actual processing and storage details must be supplied on the original language where not already documented.
2. Complete the original document facts. Review links navigate directly to the relevant field; repeated unresolved translations are grouped against the same incomplete original.
3. Use **Oversett manglende og uferdige** to repair missing or unresolved target fields across active languages. An incomplete original is never sent for translation. Existing complete translations are not overwritten by this action. **Oversett alle** remains an explicit overwrite action. Requires the existing translation engine to be available and configured.
4. Review all active languages, then click **Godkjenn og lagre**. The host independently validates required fields, consent module UI copy and review markers. No legal-compliance certification or automatic approval is asserted.

## Testing
- Targeted Node tests verify generic contract, source/migration behavior, rejection of unsafe source declarations, service-change invalidation, signed module import, independent publication gate and Preview/publication settings equality.
- Chromium test uses actual module-management UI with simulated API/translator. No live translation engine or full Windows Electron/FTP run was performed.
- The original module publisher key was unavailable; the 1.3.0 module is signed by a new key. Explicit publisher and preview version approval are required; existing security gates are unchanged.
