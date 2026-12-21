# WSET v1.0.60 – Legacy Module Migration, part 2: Analytics release independence

This is the continuation originally proposed as 1.0.59.1, not Final Acceptance. The existing package and Electron builder require a three-component release version, so the release number is 1.0.60.

## Implemented
- Website Analytics releases using the full existing 1.3 deployment/report API ABI can be signed with the existing Ed25519 module signature. The pinned 1.0.1–1.3.0 releases remain accepted by their original inventories and cannot be replaced with signed content under those pinned version numbers.
- New signed releases retain the fixed Analytics paths, capabilities and adapter contract. The module library verifies the entire signed file inventory. The user approves the publisher fingerprint and separately approves the exact PHP release; no desktop code from Analytics is executed. Import is not activation.
- Generation, Publish/Backup, restoration, standalone provisioning, transfer planning and server ownership checks use the approved signed deployment hashes in an operation-scoped trust snapshot. Archives cannot grant themselves trust. Revocation or missing approval blocks subsequent operations. To restore a signed-release backup or replace its previously deployed files during standalone provisioning, keep the exact verified module release and its approval in the local module library, including archived versions.
- The Analytics UI checks supported capabilities rather than enumerating exact release numbers. The existing Analytics UI and host consent/instrumentation adapters remain intact. A version change invalidates cached export state.
- Existing module SDK Translation Engine source retained; new `module-sdk/website-analytics` source candidate 1.4.0 is extracted from the actual 1.3.0 module with only its manifest version changed. No production key or production-signed new release is included. Existing Analytics 1.3.0 remains usable.

## Validation
- 85 tests in focused regression: 68 passed, 0 failed, 17 skipped. Legacy real-estate Analytics suite separately: 1 passed, 0 failed, 3 skipped (actual 1.0.1 package and template fixture not available). See `qa-logs/v1.0.60-*.txt`.
- Signed test copies with modified collector JavaScript and PHP report files imported, approved, selected and switched back without changing WSET. Tests also reject tampering, revoke approvals, reject replacement of pinned version, and validate signed deployment on the actual previously generated CBPM export including Publish/Backup, transfer plan, restore and Website Security v1.6.0. These are local/package tests, not a live server publication. Actual legacy 1.3.0 provisioning and API rejection tests were included; live production data retrieval was not tested.
- PHP syntax lint and Windows source inventory validation passed. Node.js available in the test environment: 22.16.0, below the declared production build requirement 22.23.4. No Windows installer, complete Astro generation, full Electron IPC/UI integration or Alwaysdata deployment performed in this release.

## Remaining migration and acceptance blockers
- Analytics is independently versionable within its existing ABI, but its consent, property/assistant instrumentation, report UI, provisioning and data client remain host adapters. It is not yet a general universal module.
- Smart Assistant and Reach & Distribution original module packages were not available. Their complete migration cannot be verified. Existing code and module packages were not removed or changed.
- Translation Engine and Website Security retain their compatibility adapters. General secret/network capabilities, portable runtime extension and migration of legacy report UI remain open. No new services, databases or template changes.
- Do not mark Final Acceptance complete until the remaining modules and real installed-application tests have passed. No changes to the original uploaded modules or template ZIPs.
