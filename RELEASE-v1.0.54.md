# WSET v1.0.54 – Universal Media, Export Validation & Video Import

## Export reliability
Templates 01–05 previously treated dynamicVideo as an image in their project validator and rewrote /assets/videos/ to /assets/images/videos/ during export. Both errors are corrected in the separately distributed templates. The WSET final public ZIP verification now checks actual hero video references against public archive files. Path traversal, missing assets and unsupported extensions remain rejected. Templates 06–10 are unchanged.

## Video import
The editor accepts MP4, WebM, MOV, M4V, AVI and MKV. Native FFprobe inspects the actual codec and dimensions. Compatible H.264/yuv420p MP4 videos are decoded to validate and remuxed without unnecessary re-encoding; other supported inputs are converted to H.264 MP4, up to 1920×1080 without enlargement, silent and fast-start. Decoder errors, oversized files and duration deviations fail safely. Original bytes and metadata are retained in project/media/video-originals, outside public export. Native thumbnails and metadata are available to the picker, including a native thumbnail path for existing videos. The picker refreshes its inventory, displays progress and error messages, and uses the existing Chromium video player for selected clips. Existing videos are not automatically re-encoded; reimport an incompatible old clip and select the new optimized version. The existing limits of 60 MiB for source and final video are retained; analysis rejects inputs longer than 30 minutes or larger than 36 megapixels per frame.

## Install/build
Extract WSET source into a new directory. Run `npm install` (new native executable dependencies) then `npm run dist` on Windows x64 using the supported Node version. The FFmpeg and FFprobe packages download platform-specific binaries at dependency installation, and the Electron build checks both unpacked Windows executables; no manual FFmpeg installation is intended for the final installed app. Offline/blocked npm or binary downloads prevent this build. For development without packaged binaries, the code can use installed FFmpeg/FFprobe. Review the applicable bundled FFmpeg GPL license and source-distribution obligations before redistribution; upstream builds are from https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1. No binary installers are included in this source release.

Import the updated individual template ZIPs 01–05, then upgrade the actual existing website project using the existing template updater. Importing to the library alone does not update a project. Templates 06–10 in the bundle are unchanged v1.0.53-compatible copies. Generate again and verify the site. Backup and rollback remain available. Other modules and design are not intentionally changed.

## Verification and limitations
- 52 passed / 0 failed / 27 skipped (targeted Node test run, see qa-logs/v1.0.54-regression.log). Skips include unavailable fixture settings and native Sharp.
- Real local FFmpeg/FFprobe (7.1.5) import tests for all six extensions, original preservation, metadata and thumbnails; production Windows bundled binaries not exercised.
- All ten actual template validators exercised on valid and invalid video paths; public organization and repeated organization tested with actual video files.
- CBPM upgrade and rollback verified with a video and original metadata; candidate verification used actual project validator, not a full Astro build.
- CBPM offline rendering (39 pages), contact and property staging, split ZIP packaging, manifest and actual public video path verified. Smart Assistant disabled in this test. This is not an Astro production build.
- Browser media picker test with real video frames and simulated IPC/transport. Actual Windows Electron installer and full Astro + Smart Assistant production export remain unverified. npm registry unavailable in this environment.
