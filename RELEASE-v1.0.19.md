# WSET v1.0.19 – Preview & Media Reliability

Source baseline: WSET v1.0.18 – Project Transaction & Safety. Stabilisation phase 2; audit findings 001–004, 008, 011 and 012.

## Changes
- Adds single HTTP byte-range support to the local preview and template-gallery video endpoints, including 206, 416, HEAD, Content-Range and Accept-Ranges. The active project preview streams validated file handles rather than buffering entire video files.
- Validates bounded MP4 and WebM container structure, video tracks and media data before import. Rejects signature-only, truncated and mismatched files. Keeps the existing 60 MiB limit; uses unique names and staged writes. No FFmpeg runtime dependency is introduced.
- Exposes MP4/WebM assets in the existing Media workspace, with usage checks, video selection/import, compatible media controls and non-destructive removal. Existing image pickers do not offer video files.
- Reframes images using copy-on-write derivatives while retaining the original asset and stable media ID. Updates model references to the new files so previous image revisions are available to undo, redo and discard. Old derivative files are deliberately retained for recovery.
- Coalesces rapid preview refreshes, uses revision-specific URLs, ignores stale bridge messages, attempts to restore scroll position, and reports media loading errors. Assigns a separate loopback origin to each opened project session and closes the previous server.
- Allows video and dynamic controls to operate inside preview. Preview-only mode requests video playback where appropriate while respecting small screens, reduced motion and data-saving settings.
- Provides a read-only, project-local homepage catalogue projection from existing XML feeds. Supports configured sale categories, area totals, city/price/reference filters and valid coordinates. No invented listings or live server-data claims. The five existing dynamic template scripts are adapted only when served by WSET preview; original template files remain unchanged.
- Resolves MapLibre from the installed WSET dependencies instead of an imported website's dependency directory. Restricts the dynamic homepage API to same-origin requests and preserves private-file protections. The map preview uses the existing scoped OpenFreeMap policy.
- Keeps the existing application architecture, project transaction protections and global UI. Media workspace changes are scoped to the feature. Does not modify any distributed template or Smart Assistant package.

## Verification
- Full regression suite: 313 tests, 297 passed, 0 failed, 16 skipped.
- New preview/media suite: 17 tests, 16 passed, 0 failed, 1 skipped (native Sharp).
- All ten actual template ZIPs passed HTTP preview tests for unsaved text/image changes, asset byte consistency, saving and reopening. The five dynamic templates additionally passed imported video range requests, local catalogue endpoint checks, media inventory checks and preview-only script syntax checks; original site.js files were verified unchanged.
- New standalone tests cover range edge cases, actual H.264/VP9 test clips, malformed video rejection, video inventory and non-destructive removal/undo, copy-on-write model and file lifecycle using an injected image processor, and catalogue filtering. FFprobe identified both fixtures and FFmpeg decoded them without errors. All 116 JavaScript source files passed Node syntax checks. The pre-existing test that accepted a signature-only fake WebM was updated to use a real fixture and a separate rejection assertion.
- Logs: qa-logs/v1.0.19-node-tests.txt and qa-logs/v1.0.19-preview-media.txt. Test environment: Linux, Node 22.16.0 (below declared engine >=22.23.4). External template ZIPs remain separate; fixture environment variables are documented in test source.

## Limits and acceptance
- Actual Windows/Electron UI, video autoplay/seeking and rendered pixels, scroll restoration and click interactions have not been verified in this environment. A previously attempted browser run was blocked by the environment's administrator policy. HTTP/HTML integration tests do not replace visual browser acceptance.
- Native Sharp and MapLibre runtime are unavailable here. Native image crop tests are skipped; the injected processor test verifies model references and file preservation, not real pixels. The MapLibre path is corrected in source but actual map rendering requires installed dependencies and live tile access.
- Container validation is not a complete codec/bitstream decoder: structurally valid media can still fail to play. FFmpeg was used for fixture verification only. H.264 MP4 or VP8/VP9 WebM is recommended, subject to actual Electron decoding support.
- Current-page iframe reloads are still used for correctness, now coalesced and revision-guarded; no generic incremental DOM patcher was introduced. Local catalogue data are not live database data. Dynamic script compatibility is explicitly scoped to the five known template families, not a universal future-template contract.
- Unreferenced derivative files are preserved rather than deleted during undo/discard; orphan cleanup, crash recovery, complete backup/restore and media-inclusive export freshness are addressed in phase 3. Full Astro/PHP publication acceptance remains phase 5. No actual Windows installer was built or published here.
- The 16 skipped regression tests are due to historical archives/module/project fixtures and unavailable native image-processing dependencies. Test with the supported Node version on Windows before distributing.

## Build and release
```powershell
npm install
npm test
npm run dist
```
Tag: `v1.0.19`  
Title: `WSET v1.0.19 – Preview & Media Reliability`

Upload the generated setup executable, blockmap and latest.yml from dist after Windows acceptance. Verify media import/replace, immediate preview, seeking, image reframe/undo/redo/discard, project switching, all five dynamic homepages, map controls and export with a disposable project before production deployment.
