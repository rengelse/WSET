# WSET v1.0.7 – Module Library & Project Module Management

- Unified Websites navigation with My Websites, Template Library and Modules tabs; remembered tab within the current session.
- Renamed the website editing navigation item to avoid ambiguity.
- Compact responsive module cards, separate project and global library sections, grouped module versions, and explicit enabled/disabled/missing/incompatible status.
- Project-specific selection, activation, deactivation, configuration and detachment; existing project data and legacy references preserved.
- Trusted generic module registry and optional manifest presentation metadata. Smart Assistant remains the only supported module type. No bundled modules or templates.
- Reversible archive/restore of unused library versions with registered project dependency checks. No permanent deletion of module bytes, protecting backups.
- Unimported workspace module ZIPs shown only when present. Approval remains explicit.

Validation: six new backend tests and Chromium UI tests with mocked IPC. Actual Windows Electron build and actual Smart Assistant module ZIP integration must be confirmed on Windows. Existing packaging and updater configuration unchanged.
