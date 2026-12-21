# WSET module administration – contract v1

> v1.0.28 extends this historical website-module contract with the application scope. See [PROGRAM-MODULE-CONTRACT-v1.md](PROGRAM-MODULE-CONTRACT-v1.md) for the current program module lifecycle. Smart Assistant remains the registered website adapter; Translation Engine is the registered declarative application adapter.

This release introduces a trusted adapter registry (`designer/core/module-management.mjs`) and metadata-driven module cards. This is an extension of the existing `wset-website-module-v1` contract, not a new executable plug-in system.

## Existing archives
A ZIP contains exactly one `modules/<id>/module.json` identity; the registered adapter validates the complete archive. Smart Assistant is the first and only registered adapter. Its existing manifest fields, paths, public scripts, CSS, endpoints, engine and `manual-two-zip` deployment contract remain unchanged. Its module version and SHA-256 archive checksum identify an immutable approved version. No executable code, installer or build script from an imported module is run by WSET. Publication still uses the trusted website build pipeline.

Optional presentation metadata in `module.json`: `name` (plain text up to 120 characters), `description` (plain text up to 300 characters), `icon` (symbolic token: `bot`, `puzzle`, `calendar`, `home`, `chart`). Legacy archives have adapter defaults. Unknown icon values and invalid text are ignored, not interpreted as markup or file paths. Module-engine compatibility is supplied and verified by the adapter. Import, discovery and selection retain existing ZIP safety and checksum checks. No arbitrary modules are accepted; no new permission or dependency execution framework is claimed.

## Adapter interface
A trusted WSET Core adapter defines identity, presentation defaults, supported engine, configuration target, listing, discovery, import, resolution, reference, retirement and project configuration/activation functions. The generic catalogue emits grouped versions, assigned project modules, archived versions, candidate ZIPs and issues. New module types require a trusted Core adapter, compatibility and publication integration, and tests. The UI does not hardcode Smart Assistant cards. Configuration opens the existing registered settings target.

## Project isolation and lifecycle
The active project is identified by both project ID and root. Smart Assistant uses the existing `smartAssistant.moduleRef` and `enabled` fields; `null` is an explicit absence, missing ref retains the previous legacy fallback. Attaching a version does not implicitly enable it. Enabling validates the installed version and pins the exact reference. Detaching disables it, clears the reference and retains configuration. Changes use project history and must be saved. Importing into the library does not change explicit bindings in other projects. No app update migrates project files.

Unused versions can be removed from the active catalogue by reversible retirement markers; the original module bytes remain available for older backups and external project archives. Retirement checks saved active and archived workspace projects plus unsaved active state, and blocks known dependencies or failed inventory. A retired version can be restored or explicitly reimported. The legacy default remains resolvable, and older backups are not modified. There is no physical deletion of module files in this release.

## UI separation (v1.0.17)
The Websites → Modules catalogue requests global library data without an active project. It does not display or modify assignments. Project-specific Smart Assistant configuration remains in Settings → AI-chat (including on/off, version selection and detachment). The generic project mutation API is retained for compatibility and future adapters. Archive protection still inventories saved projects, archived projects and the unsaved active project. The existing publication-dialog import fallback is unchanged.
