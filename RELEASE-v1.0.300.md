# WSET v1.0.300 – Property Architecture Final Consolidation & Acceptance (test candidate)

**Status: further consolidation delivered; final acceptance NOT achieved.** Exact base: v1.0.299 FULL SOURCE. The remaining legacy modules are not all physically removed. No modifications to customer projects, MAL-12 v1.0.96, Property Service v0.4.5, MariaDB or Alwaysdata.

## Changes
- Remove old XML commit/activation/target-recovery implementation from Server Manager. Direct New/Existing publication rejected before writes even with an asserted old register context. Shared import target reader used directly instead of loading the obsolete register implementation. Website/furniture/rental transaction path retained.
- General editor no longer implements local property draft or marking mutations. `property-module:update` still configures website pages; native Property Service workspace edits server data.
- Active publication filter now lives in `property-service-publication.mjs`, excludes legacy property XML/status without loading old register engine. Native export separated into `native-property-export.mjs`; original local exporter remains historical source. Shared XML HTTPS / authentication helpers extracted into `xml-http.mjs` with existing URL and pinned DNS rules. No additional network calls introduced.
- Historical encrypted supplier credential reader is read-only and labelled migration-only; no acquisition engine imported in main's vault. Credential contents are not deleted; original validation/decryption retained. Native journal guard separated from legacy XML transaction replay.
- Remove no-op legacy operation polling, permanently empty own-import panel, dead duplicate queue branch and unusable standalone XML-source tab. No redesign of active native register/queue/own-ad layout.
- Manifest and version updated. Four narrowly scoped modules added; no whole legacy source file deleted in this release. Net designer JS/MJS/CJS size reduced by 4,588 bytes; physical lines +23 due to extraction. This is a dependency consolidation, not a claim of large net code deletion.

## Evidence
- 98 targeted Node tests passed, zero fails/skips. Includes current native tests, publication fixture, old credential contract, export, data ownership, workspace, archive guard. Five browser scripts exited 0, 46 printed PASS checkpoints (not 46 independent tests).
- Entire Node manifest completed: 281 files, 1,756 reported tests, 1,423 pass, 63 fail, 270 skip. Reference v299: 280 files, 1,755 reported tests, 1,421 pass, 63 fail, 271 skip. Same 63 failed identities by file/name; no new failed identity, not proof of identical root causes. Current run includes actual Property Service fixture in environment; both use actual MAL-12 v1.0.96. No missing tests were silently skipped by runner. Six obsolete direct XML commit integration cases replaced by two no-write/ownership-boundary tests; five additional v300 tests. Historical direct draft transformation test calls its original historical helper instead of the live editor. Retired test contract list and full logs in recovery/V300.
- Node v22.16.0 is below package.json required >=22.23.4. No Windows/Electron build, real FTP/SFTP publication or live database acceptance. No production approval. See recovery/V300/acceptance-matrix.md and failure-comparison.json.

## Installation
FULL SOURCE in a fresh program source directory or UPDATE over exact v1.0.299. No file deletions in this update; if updating from before v299, follow earlier deletion manifest or use FULL. Not a signed installer. Do not overwrite customer projects or change server data.
