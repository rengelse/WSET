# WSET v1.0.299 – Complete Legacy Architecture Removal & Code Consolidation

Status: partial consolidation / test candidate, NOT final acceptance. Based on the exact v1.0.298 FULL SOURCE. No modification to MAL-12, private Property Service, MariaDB schema, or deployed server.

## Implemented
- Remove 41 old IPC channels (38 individual and 3 operation-queue channels) from the main process, instead of keeping disabled implementations. Remove 33 direct property IPC invocation references from preload; native service, address tools and native partner export remain.
- Remove old local/server register gateway, remote client and local operation-queue paths from normal main-process execution. Remove old UI branches for register, feeds and own-property drafts, preserving native rendering and current user workflows. Generic publication remains for website, furniture and rentals, not old property commits.
- Remove three runtime modules physically: property-operation-queue.mjs, property-remote.mjs and property-server-auth.mjs. Delete the corresponding obsolete standalone server-auth test and retire identified individual direct legacy tests. See recovery/V299/retired-tests.json. Historical project data and archives are not deleted.
- Preserve the configuration-only property-module:update operation while denying direct legacy property mutations; existing project/permission guards remain. Retain the compatibility marker propertyServiceNative=true, not a choice between engines.
- Correct build/app-files.json: remove deleted modules, add native-workspace.mjs and property-service-publication.mjs which were missing despite being introduced in earlier releases. Source inventory now passes.

## Evidence and limitations
Net reduction in designer JS/CJS/MJS source: 750 physical lines and 188,825 bytes across eight affected runtime files, including three removed modules. This is a net measurement; several files use long compressed lines. No claim that every obsolete function is gone.

73 targeted Node tests passed; 0 failed / skipped. Five Python/Playwright Chromium scripts exited 0 (46 printed PASS checkpoints, not 46 independent test cases). Test and browser logs are in recovery/V299. Includes actual MAL-12 v1.0.96 and Property Service v0.4.5 fixtures. Source inventory and syntax checks pass. Initial local fixture configuration was wrong (503); corrected runtime fixture path and reran successfully. Full 280-file Node suite and remaining browser scripts have not been run. Some older tests still assert prior contracts; retirement of direct obsolete tests does not establish replacement coverage across every scenario.

## Not closed
See recovery/V299/remaining-legacy.md. Remaining shared/legacy dependencies and dead UI helpers must be resolved before F06/F07/F08 or the architecture can be considered fully closed. Full Windows/Electron, signed installation, live MariaDB/Alwaysdata and direct publication remain unverified. CB1 production binding is deferred per project decision.

## Installation
Use FULL SOURCE in a fresh source directory (recommended), or apply UPDATE over exact v1.0.298 with the four file deletions in DELETE-MANIFEST-v1.0.299.txt. Backup first; no customer project directories or database contents should be removed. FULL SOURCE is not a signed installer.
