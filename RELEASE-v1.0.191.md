# WSET v1.0.191 – Complete Universal Module Deployment & Lifecycle Management

Based on WSET v1.0.190. No changes to external module or template ZIPs. The existing Security and Analytics installation/maintenance paths remain intact.

## User workflow

Under Nettsteder → Moduler, an active compatible module shows Serverinstallasjon. Select a signed and approved version, connect to the correct SFTP server profile, verify the current installation, then choose Installer / reparer modul. The confirmation shows the exact account, webroot, old/new versions and changed/new/removed/public file counts. Use a maintenance window: activation is a staged, recoverable multi-file transaction, not an atomic application switch. For an intentional rollback, select an older trusted compatible version and explicitly confirm the same action.

## Compatibility and scope

- Existing signed universal v1/v2 modules with independently attributable assets and/or backend resources can use the existing manifest; no format migration is required for existing modules. A module without independently attributable files does not gain a server action merely because it is imported.
- Private PHP, generated public PHP wrappers, JS, CSS, static signed JSON, and explicitly declared passive resources can be managed inside the module namespace. Smart Assistant adapter uses the known assistant-v2 runtime paths, preserving the exact already-published Analytics/consent transformation when present. Unrecognized transforms are rejected.
- Added/removed private helpers and passive resources are supported. Project-generated settings, credentials, persistent data, shared HTML, security policy and other module files are not replaced. Self-contained server modules without HTML/website hooks, project binding, provisioning or document-review requirements can be installed separately after an ordinary WSET website publication. Other new modules require their initial website integration first.
- New entrypoint scripts/styles, changed settings schema, endpoints, permission/website contracts, non-independent package hooks, or changed WASM require the ordinary publication path. Existing public HTML is not modified during a separate update. Browser/CDN caches may retain an older version of an asset referenced by an unchanged URL; ensure the hosting cache revalidates or perform the normal publication when immediate cache invalidation is required. Server-side file verification is not a guarantee of live client execution.
- Existing `assets` continues to declare directly injected JS/CSS files. Optional universal-v2 `resources` is an additive declaration for flat `resources/<name>.json|png|jpg|jpeg|webp|avif|gif|ico|woff2` (public module asset namespace) and `backend-data/<name>.json` (private module namespace). These resources are signed, bounded and not injected as scripts. Reserved settings and sensitive public config filenames are rejected. Public resources must never contain private data. Static literal `emit-json` outputs are independently attributable only when not transformed by WASM or `replace-json`; settings-derived JSON stays untouched.
- Only verified SFTP is supported by the generic transaction. Existing module-specific mechanisms keep their existing transport rules. No arbitrary DB migration, schema downgrade, application-specific health check, generic uninstallation or cross-release data rollback is inferred from a file ZIP. Use the established module-specific migration/maintenance contract where available; otherwise require explicit supported migration design. File rollback is implemented; it is not database rollback.

## Integrity

Signed source inventory is matched against the existing project-specific ownership manifest. Unknown or changed files, unsafe directories/symlinks, wrong owner/webroot and inconsistent manifests fail closed. New files cannot overwrite unrelated existing files. Removals only affect previously attributed exact module-owned files. Each write/delete, applicable security/publication manifest update and version receipt are staged with SHA-256 checks and compensated on failure. The full website publication refuses a downgrade of an independently tracked module; a fresh verified selection of the same or newer signed release is allowed. Independent Analytics ownership planning retains unrelated receipts. The legacy Security/Analytics install mechanisms are preserved rather than replaced by guessed generic operations.

## Verified locally

- 20/20 targeted deployment tests, including public asset update and repair, first install, new/deleted resources, rollback, signed Smart Assistant SDK with conversion adapter, actual SEO 1.1.0 package, version guard, and passive-resource publication.
- 25/25 packaging tests with the available MAL-12 fixture; source inventory passed.
- Chromium test of existing module card, action availability, IPC and status passed.
- Native local MAL-12 v1.0.64 rendering/publication pipeline with actual SEO 1.1.0, Analytics 1.5.7 and Security 1.8.0 ZIPs passed. 609 asset references, 334 transfer rows, Publish/Backup/restore passed. SMTP syntax checked; no mail or external service was contacted. Test map renderer uses placeholders; not a full Astro/Windows build.
- Seven managed SEO files in the user's latest exported www.zip matched the signed v1.1.0 inventory exactly.
- Wider test run: 54 pass, 7 skipped, 2 fail; both failures reproduced in unmodified v1.0.190 (removed legacy furniture export and missing isolated renderer in historical full-generation test). The later two new targeted tests also passed.

Real SFTP deployment, remote PHP/business behavior, production database migrations, CDN cache invalidation and Windows NSIS build were not exercised. Actual Smart Assistant, Privacy, Reviews, Currency, Translation and Booking module ZIPs were not present in this development context; SDK tests are not a claim of certification of those installed releases. Do not deploy an unverified update to a production database without a module-specific migration plan.
