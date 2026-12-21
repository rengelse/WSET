# WSET v1.0.63 – Universal Module Adapter Decoupling

Status: **partial adapter decoupling**, not final architectural acceptance.

## Changes
- `module-publication-pipeline.mjs`: host-owned, ordered production stages `assemble`, `finalizePackage`, `protect`, `beforeValidate`, with duplicate-stage rejection and validation after each successful stage. Processing is performed on working archives and a cloned manifest; existing export/Publish/Backup transactions remain responsible for disk commit and rollback.
- `publication-stages.mjs`: composition root for the generic module stages, core media/currency features and legacy bridge.
- `legacy-publication-adapters.mjs`: moves Smart Assistant build preflight, assembly and deployment instructions; Analytics assembly and archive validation; Website Security protection out of the generator's direct implementation. Existing compatibility/security checks and response fields remain.
- `finalizePackage` is an optional, signed v2 module hook run after assembly of all public and private assets and before Website Security. It permits existing bounded declarative/WASM operations, with JSON output restricted to the module's own namespace. Added `require-absent-file` to the package inspection operations. New finalization outputs participate in the same manifest and validation process. Report panels accept finalization records.
- No new permissions granting arbitrary code execution, private file reads, network access or cross-module writes. The existing PHP and native legacy module approvals still apply.
- No changes to the project overview/task management, other UI layouts, project data, templates or original module packages. The status bar is updated to the new WSET release number.

## Compatibility
Existing module contract v1/v2 packages remain usable without reimport. A v2 package opting into the new hook requires WSET v1.0.63 or newer. Earlier WSET versions reject unknown hooks. Module signers and runtime approvers must be trusted through the existing mechanism. No new server software is required.

## Verification
- `qa-logs/v1.0.63-regression.txt`: 71 passed, zero failed, six skipped across the focused regression suite. Three CBPM offline builds (14 pages each) exercise signed Smart Assistant with Analytics, including two with Website Security and one with estate/conversion functions. Also includes CBPM package tests, unknown modules, WASM, report panels, existing overview-task storage and Windows package inventory.
- `qa-logs/v1.0.63-full-finalizer.txt`: separate rerun of the full offline export test with the new finalization hook enabled, 144 pages, Publish/Backup and restore. One passed, zero failed. The rerun is not an additional unique regression test.
- Offline export uses actual template scripts with a simulated Astro installation. Full Electron/Windows installation, actual Astro build and remote publishing are not verified. Six skipped tests lack optional fixture inputs in the regression run.

## Remaining work before final acceptance
The compatibility bridge is still bundled host code. Existing Smart Assistant, Analytics, Website Security and Translation Engine are not fully migrated to one universal contract. Their version upgrades can use the established signed-release ABIs, but changes outside those ABIs may still require WSET changes. Legacy IPC/UI, Analytics provisioning and secure HTTP/reporting, assistant renderer integration, Security's package-transform runtime and Translation Engine service integration are still module-specific. Complete independence requires generic capability contracts and migration of the four actual packages, with parity tests. Do not remove legacy validation or declare final acceptance before that migration succeeds.
