# WSET v1.0.153 – Website Management & Backup Simplification

Baseline: the approved 1.0.152 Project Registry Consistency Fix, not the discarded earlier release with the same version number.

## Changes
- Mine nettsteder: two primary actions, Nytt nettsted and Åpne nettsted. Native disclosure dropdown with Åpne prosjektmappe, Opprett sikkerhetskopi, Gjenopprett sikkerhetskopi. No duplicate workspace action; topbar unchanged. Existing project-card operations remain available. Template import remains in the template library. New UI labels have NO/EN/ES translations.
- Create backup: select a registered, readable active website (current website preselected if available); choose a destination directory using the existing authorized Electron route. Existing backup engine, integrity manifest and no-overwrite semantics are retained. External archive filenames include the project name, timestamp and unique identifier. Existing per-card recovery archive path is unchanged. The existing rule requiring saved changes is retained; no automatic discard of edits.
- Restore: existing identity-preserving backup recovery accepts ordinary editable project ZIPs as well, with a new identity if the archive does not contain the original one. Template ZIPs remain for the template library; deployment ZIPs are not editable project archives. Existing backups are checked and duplicate IDs rejected before extraction; no project folder overwritten.
- Project archive consistency: an explicit validated template descriptor can substitute for absent package.json in project archives, consistent with v1.0.152 registry behavior. No synthetic package.json. Other required archive source files remain required; backup creation also checks the other files that restore requires.

## Verification
- Node targeted regression: 43 pass, 0 fail, 17 skip (external website fixtures unavailable), 60 total. See qa-logs/v1.0.153-regression.tap.
- Chromium dashboard UI tests: dropdown navigation, no layout shift, 520/760/1000/1400 viewport widths, escape/outside close, backup selection, cancel/success and restore, empty state. IPC simulated. Registry browser regression also passes. See qa-logs/v1.0.153-*-browser.txt.
- Source inventory and changed JavaScript syntax checked. No actual Windows build, Electron native dialogs, NAS/cloud disk or real user website tested. Existing hard-link-based atomic backup commit requires compatible filesystem; unsupported targets fail rather than silently falling back. External destination is chosen by the user.
- Project backups include saved project files allowed by the existing archive contract, project identity and tasks. Local credentials and server database are separate; module installers/trust and password setup may need separate recovery. Do not use a public web directory as backup destination. Existing archive limits/exclusions apply.
- No changes to registry engine, task storage, Analytics recovery, templates/modules or publication engine. No new runtime dependency.
