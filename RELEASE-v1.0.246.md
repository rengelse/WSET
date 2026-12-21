# WSET v1.0.246 – FTP Administration & Property Classification Integrity

Base: v1.0.245. No module, manifest, template or rental functionality changes.

- Manual remote file operations no longer reject managed property paths. Existing authorization, server operation lock, delete confirmation, name checks and non-recursive directory deletion remain in effect.
- For intentional upload/overwrite of managed files, use a normal local folder outside Publish, with Overfør alle (or Kun nye filer). Sync and transfers originating from Publish retain managed-register protection in every mode applicable to Publish. The server's own permissions still apply.
- In-memory register view invalidated after remote browser operations and general transfer completion. Offline verified cache remains separate. No automatic deletion or rewriting of register data or obsolete links.
- Empty verified server register is authoritative. Deleted link targets no longer generate an empty conflict. Separate identities from the same source are not cross-feed candidates; known distinct units with a shared development reference remain distinct in the same-source register. Cross-feed pending candidates require an ID/reference alias and no conflicting known city, province or type. Rejected or dismissed candidates do not independently block pending records. Register candidates and link review remain conservative. New counts/filters exclude duplicates; legacy link review can also be counted as a possible register match. One status chip, details identify matching queue source or register record. No automatic merge.
- Removed middle empty-register refresh button; top refresh and no-results reset retained.

## Verification
- Targeted 142 tests: 140 pass, 0 fail, 2 skipped (external license fixtures unavailable).
- Additional 120 tests: 118 pass, 1 fail, 1 skipped. Existing failure `published restrictions, sale/rental and category transitions hide the same ID and require explicit review to restore` reproduces unchanged against v1.0.245 (same assertion at xml-engine-step1-v240.test.mjs:38:482). No changes to rental workflow to address it in this release.
- Electron Builder configuration and approved 292-file inventory pass. Native Windows build and real FTP server not tested here. Actual RedSP snapshots for N8638/N10007 unavailable; synthetic cases verified.
