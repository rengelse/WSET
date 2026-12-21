# WSET v1.0.152 – Project Registry Consistency Fix

Baseline: the delivered v1.0.151 Project Registry & Task Persistence ZIP (replacement release line based on v1.0.149).

## Fix

A valid native WSET project can be opened when `package.json` is absent: `readProjectTemplate` uses the explicit `project/template.json` descriptor. The old workspace refresh unconditionally required `package.json`, silently dropping such a project after successful registration. A synthetic native project reproduced opening/registration with an empty dashboard list in the original v1.0.151.

Workspace registration, discovery and the existing recycle-bin deletion path now use a shared non-executing project marker check. It requires `project/website.json` and either the conventional ordinary `package.json` or, if that file is absent, a safe, bounded, validated `project/template.json`. The native descriptor is checked without executing imported code. Existing legacy marker behavior is retained. Existing identity, workspace boundary and recycle-bin safeguards are unchanged. Registered candidates with missing required files now report a path-specific warning instead of silently skipping them at that refresh. Incomplete unrelated folders are still ignored. No synthetic package file is generated. No project metadata migration, task storage change, Analytics change, rendering change, publication change or module change.

## Validation

- Original baseline: four new reproduction tests fail; first test successfully opens and registers the synthetic project, then fails because the dashboard list is empty.
- Corrected release: six new tests pass. They cover opening/listing, restart, missing/corrupt register, new workspace, tasks and identity, multiple projects, archive/restore, incomplete folders, duplicate IDs, missing-file diagnostics and simulated recycle-bin removal.
- Combined selected Node regression run: 51 passed, 3 failed, 4 skipped (58 total). All three failures also reproduced in original v1.0.151: two preview tests require missing native MAL-12 fixture; historical workspace-rc47 test file imports removed legacyTemplateDescriptor export. Four skips require unavailable original templates. All 9 task persistence and 11 Analytics recovery tests pass. Actual server and Windows application not used.
- Existing Chromium dashboard test (mock IPC) passes. Source packaging allowlist and workspace JS syntax checked. Test logs are under qa-logs/v1.0.152-*.

## Acceptance

Use the existing workspace, reopen Costa Blanca 1 and open Mine nettsteder. Expected: one site, with the same ID and tasks; restart and repeat. No need to recreate the project, delete the registry, reinstall modules or republish. The actual user's project directory was not supplied, so the missing-package cause is a reproduced candidate, not confirmed on their machine. Project archive export/import code still has its pre-existing package.json requirements and is outside this fix. Full Windows/Electron and actual project acceptance remain outstanding. Node v22.16.0 Linux used for tests; required build version unchanged. No Windows installer built.
