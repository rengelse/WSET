# WSET v1.0.115 – Universal Preview & Language Independence

Development candidate, based on WSET v1.0.114. No change to the delivered MAL-12 v1.0.41 archive, reviewed renderer sources, website UI design, module architecture or publishing pipeline.

## Changes

- Remove unconditional legacy REDsp roster expansion from `migrateProjectForDesigner`. The website language list, order, enabled flags, metadata and default language are preserved exactly. A prior migration marker is neither needed nor rewritten. Previously added languages are not automatically removed: a saved configuration may reflect a deliberate choice. Existing translation seeding remains; it does not add roster entries.
- The three WSET application languages are independent from website locales. The project is the authority on active/default website languages; a new project inherits the template's own configuration. No three- or eleven-language limit was introduced. This does not certify translations or module-specific locale support.
- Both preview servers use `preview-catalogue-assets.mjs` for the two furniture browser assets, preferring actual template public files and using trusted WSET fallback only when legacy files are absent. Disabled furniture pages are not served. The gallery remains read-only and sandboxed; no new arbitrary JS paths or Node execution. Unsafe/symlink/oversize sources are rejected, not silently replaced by fallback.
- Actual MAL-12 v1.0.40 → v1.0.41 update staging exposed a compatibility bug: the reviewed furniture main is not an ordinary annotated section graph. Compatibility now verifies the native catalogue output and its supported furniture hero. Unsupported additional sections and missing text/style bindings still block the operation. No modifications to reviewed renderer hashes or relaxation of the remaining update checks.
- Source packaging allowlist updated; three historical tests now check the actual roster or explicitly configure their test language instead of relying on automatic REDsp expansion.

## Verification

`npm test`: 748 tests, 589 passed, zero failed, 159 skipped. Six new tests passed, including actual MAL-12 ZIP import and update staging, exact roster preservation, UI locale isolation (VM/mocked DOM), real HTTP assets and security boundaries. The real update test checks identical saved project JSON in the candidate and rejects an extra unsupported catalogue section. It does not commit a real production build.

MAL-12 v1.0.41 parity script rerun on a disposable extraction with only its required WSET version assertion updated from 1.0.114 to 1.0.115 and the gallery asset expectation made mandatory. The original template archive is unchanged. Results: 26 source hashes, 99 raw renders, 198 offline/structured shell checks, 198 project/gallery HTTP page checks, 93 edited route/footer checks against WSET's publication transform and 132 multilingual preview routes after save/reopen. Both gallery catalogue resources return HTTP 200. See `qa-logs/v1.0.115-mal12-parity.txt` and `qa-logs/v1.0.115-regression.txt`.

## Release boundary

Node v22.16.0 in the test environment is below the declared minimum of 22.23.4. Full Windows Electron build/installer, visual browser tests, real Astro production build, live PHP/XML/booking and FTP/SFTP deployment were not verified. Skipped tests are not passes. Full publication and the actual update commit with a successful production build remain acceptance tasks. The reviewed renderer pack remains specific to MAL-12; other templates retain their supported renderer/fallback paths. This is not universal visual parity certification.

## Reproduce

Set `WSET_MAL12_40_ZIP` and `WSET_MAL12_41_ZIP` to the two delivered archives. Set `WSET_MAL12_SOURCE` to an extracted v1.0.40 source and `WSET_MAL12_OFFLINE` to its generated offline output. Run `npm test` in a supported Node environment. Without these fixtures, related tests skip. Use a test project and staging host before any production publication.
