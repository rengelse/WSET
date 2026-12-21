# WSET v1.0.33 – Smart Assistant Settings & Layout Cleanup

## Improvements
- Replaced project-level Smart Assistant module version controls with the existing WSET on/off switch. Disabled assistant settings are hidden, not discarded.
- Centralised Smart Assistant version selection in the shared module library, independently of Translation Engine. Importing a module does not select it automatically.
- Added explicit global version adoption confirmation, compatibility checks for registered active and archived websites, and protection of the globally selected version from archiving or deletion.
- Preserved prior project-specific references as historical data. Global selection is authoritative for new builds and preview; previous references are not automatically rewritten. No implicit fallback to a previous or newest imported version.
- Compacted identity, conversation and capability controls, moved the preview beside conversation fields, added individual shortcut pairs and collapsible advanced settings.
- Kept original localized identity, profile, avatar, tone, shortcut, timing, translation and industry controls. Shortcut pairs use the normal project save path and reject incomplete entries.
- Removed redundant project module administration controls and the hardcoded assistant version from the status bar.
- Retained the existing module security, export verification and universal test-publication safeguards.

## Migration / first use
Open **Websites → Modules → Smart Assistant → More → Select global version**, choose an installed version and confirm. This step is required even for previously enabled sites. The application checks compatibility with registered sites; if an enabled site has incompatible settings, adjust it or turn it off and save it first. The selection applies within the current workspace, not across separate workspaces. Existing published websites are unchanged until regenerated and published. An enabled project without a valid global selection cannot be built; it can always be turned off. Archived project references remain historical after global adoption; previously selected module versions may be retired when no longer globally selected. Before adoption, legacy reference protections remain. External project backups outside the workspace are not scanned.

No changes to the distributed Smart Assistant, Translation Engine or website template archives. No changes to other WSET pages or global design. A compatibility-only resolver remains for historical module references, not for the active app build/preview path.

## Verification
- 423 regression tests: 407 passed, 0 failed, 16 skipped (missing historical archives and native Sharp/runtime resources).
- All five new global module selection tests passed, including actual Smart Assistant v2.0.0 and actual Mediterranean Premium project persistence.
- All 135 JavaScript runtime source files passed syntax validation; 165 application allowlist entries match source inventory.
- Chromium UI tests passed for Smart Assistant settings, global save, incomplete shortcut validation, module version selection and equal card dimensions. These use simulated Electron IPC; website editor commands in the settings test execute the real Node Core.
- Nordic Modern offline two-ZIP generation with Smart Assistant enabled and disabled passed; local publication plan and export integrity checked; Translation Engine excluded.
- Windows Electron runtime, installer, native Sharp, live Astro build and production hosting remain unverified. Universal AI mode remains test-only. In-progress shortcut edits must be completed and saved; the full app-shutdown path is not exercised in Chromium.
