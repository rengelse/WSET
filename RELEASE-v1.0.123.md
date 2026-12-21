# WSET v1.0.123 – Universal Analytics Module Decoupling

Authoritative baseline: supplied WSET v1.0.122 Unified Renderer & Localized Settings. No changes to renderer/compiler, template sources, project data format, Analytics database schema, report reader or dashboard layout.

## Implemented
- Select the existing full furniture ABI from the exact signed capability/file inventory, independently of release number. Preserve signed v1.3 ABI and exact legacy release inventories. Unknown unsigned legacy-format library entries remain inert for backward compatibility; publication remains blocked.
- Import and select verified signed full-ABI modules, retaining publisher trust, per-content backend approval, exact file namespaces and storage exclusions. No hardcoded per-release inventory for new versions.
- Central consent publishes the selected module collector and collect endpoint through deterministic compatibility transforms; it no longer overwrites these with v1.4.0 for signed full-ABI modules. Keep server-side proof, current statistics choice, same-origin cookies and the host AI/conversion consent adapters. Reject incompatible slots and verify entire derived inventory. Legacy v1.4.0 central bytes remain valid.
- Both consent bridges delegate AJAX estate events to the module's trackEstate API when available. The v1.4.1 retry and duplicate acknowledgement code remains intact. Preserve old bridges for legacy archives.
- Furniture capability shown via existing capability controls; update wording, not layout. Preserve the renderer and all project localization logic.

## Verification
Full local Node regression: **608 passed, 0 failed, 171 skipped (779 total)**. Five new tests included in this count: signed v1.4.1 and future version fixture import/selection/rollback, central publication integrity and furniture routes, simulated collector retry/revocation, actual MAL-12 v1.0.44 property and AJAX source integration, actual transformed PHP denial without consent before database access. Original v1.4.0 module ZIP tested. New signed test packages use ephemeral test keys only. Initial regression detected an overly strict import rejection of inert old-format packages; corrected and retested with explicit publication rejection. See `qa-logs/v1.0.123-regression.log`.

Not verified: full real PCC module package (not supplied; synthetic verified-provider declaration fixture used), real full MAL-12 renderer/export pipeline, live SQLite/MySQL transactions (PDO drivers unavailable), live production webhost, Windows/Electron build. Node v22.16.0 used for tests, below declared build minimum v22.23.4. No production readiness claim. The earlier Analytics v1.4.1 source candidate is not a signed installable module. Maintainer must sign it using an established publisher key; see ANALYTICS-SIGNED-RELEASE-v1.md. No production key included.

## Scope remaining
Core still owns host report client/workspace, template event adapters, consent compatibility transforms and established ABI. New capabilities outside this ABI require deliberate compatibility work. All-scope synchronization, stale/empty distinction, and end-to-end production acceptance remain open before Analytics v1.4.1 can be accepted. No changes to dashboard, templates, modules or persistent data in this WSET release.
