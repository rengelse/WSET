# WSET v1.0.65 – Dynamic Module Discovery & UI Decoupling

## Scope
Fix the reported Smart Assistant status mismatch and the phantom Website Security settings category. No layout redesign, changes to original module ZIPs or templates. Existing project data and tasks remain compatible.

## Implementation
- `moduleCatalogue()` now projects `presentation`: verified installed-version availability, configured activation for the current project, selection state, settings route/type/icon and optional legacy workspace tab. Smart Assistant reads `site.smartAssistant`, not the nonexistent `site.assistant`. The status describes local configuration and selected version, not verified live deployment.
- Overview and module library use the same status model. Website settings are the fixed core settings followed by installed website/hybrid/universal modules from the actual catalogue. An archived-only or absent module contributes no settings entry. Translation Engine stays application-scoped.
- Legacy settings routes are host-owned compatibility metadata. Existing legacy settings panel bodies remain in the renderer so existing controls keep working. The legacy Statistics workspace tab appears only when the Analytics package is installed. New signed universal IDs automatically receive a module settings route and reuse the existing declarative settings and reporting renderer; no per-ID UI code, executable HTML, or new permission added.
- The settings catalogue is reloaded on entering Settings or changing project; stale asynchronous results are rejected. The embedded universal panel is scoped to a single module. Version management stays in the module library. Archive/delete retain existing approval and selection constraints.
- Universal module deactivation retains previously saved settings as an inactive project record; inactive IDs are excluded from generation hooks and production resources. Re-enabling validates settings against the selected signed manifest. No project migration required.

## Verification
90 passed, 0 failed, 8 skipped out of 98 selected Node tests. Included real Smart Assistant 2.0.0, Website Analytics 1.3.0 and Website Security 1.6.0 ZIP imports, unknown signed module import/selection/activation/deactivation/archive/delete, and transformations of the existing CBPM offline export. Three Chromium smoke tests using the actual UI and simulated Electron IPC passed separately. Source inventory and syntax checks passed. See qa-logs/v1.0.65-*.txt. No complete Windows/Electron build or live web hosting test was performed. No claim of full removal of old specialized panel implementations; the four legacy adapters remain for compatibility. Universal module UI is limited to the existing supported declarative components.
