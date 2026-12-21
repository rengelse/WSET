# WSET v1.0.34 – Media Library & Video Thumbnails

## Improvements
- Display real still frames from MP4 and WebM videos in the existing media library, using Chromium's video decoder and a seek to approximately 20% of the duration.
- Generate thumbnails on first library display, including immediately after media-library imports, and for existing videos without migration or reimport. Videos imported from the website editor receive a thumbnail when the media library is opened.
- Display duration and playback indicator on the thumbnail, and format and file size on grid cards.
- Keep video card heights consistent, truncate long names to two lines, retain the complete filename in the title and details panel, and support grid/list views.
- Preserve the existing selected-video player and media references. No card autoplay, no conversion or replacement of the original video.
- Add a bounded persistent cache under WSET user data (`video-thumbnails-v1`), with at most 256 entries under normal operation, individual JPEG data URLs limited to 120,000 characters and an additional bounded in-memory cache. Cache keys include project path, video path, and file revision metadata (size, modification time, change time, inode). This is a disposable presentation cache, not an authoritative content hash. Cache misses and unsupported or damaged videos are handled without blocking the library. At most two thumbnail requests run concurrently; pending decoding is cancelled when no longer relevant.
- Limit preview-server CORS for thumbnail extraction to requests carrying a distinct per-project-preview token; ordinary video requests retain the existing policy. Existing HTTP Range and safe-path checks are preserved. Cache IPC uses existing project-session authorization and validates project root, video path and revision.
- Cache lives outside the project and is not added to project exports or website publication archives. No changes to website templates, Smart Assistant, Translation Engine, publication code or project model.

## Verification
- Full Node regression: 426 tests, 410 passed, 0 failed, 16 skipped, with the ten existing template archives and available module archives configured as fixtures.
- Three new targeted core tests: token-specific CORS and exact byte-range content; video revision change and unchanged project model; disk cache persistence, bounds, path/revision protection and unchanged original file bytes.
- Chromium harness: real H.264 MP4 fixture and the actual Dynamic Real Estate WebM example decoded to JPEG, duration display, invalid MP4 fallback, no card autoplay, consistent card dimensions at four window widths, grid/list and details player controls, persistent Node disk cache reuse on reload.
- Browser environment blocks file/loopback navigation. The browser harness substitutes actual fixture video bytes via data URLs and mocks Electron IPC while calling the real Node cache implementation. Actual HTTP behavior is covered by separate core tests. End-to-end Electron on Windows, installed application media codecs and browser-to-preview CORS behavior remain to be verified on the target machine. Unsupported codecs or a temporarily unavailable cache fall back gracefully; no FFmpeg dependency added.
- All 137 JavaScript runtime files passed syntax validation; all 167 installation manifest entries exist.
- Test environment Node v22.16.0 is older than the declared minimum v22.23.4; Windows packaging and live production publication have not been run.

## Build
Use the declared supported Node version: `npm install`, `npm run dist`.
