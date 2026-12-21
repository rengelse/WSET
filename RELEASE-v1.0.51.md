# WSET v1.0.51 – Universal Media Rendering (phase 1)

## Scope
WSET-owned media settings foundation for home hero sections on existing dynamic renderer profiles (Mal 06–10). Template archives are unchanged. Mal 01–05 and other media positions are intentionally deferred to phase 2. Existing template video player and slideshow runtime are reused, not replaced by a new player. Use the updated template versions introduced in WSET v1.0.44 (06/07/08/10 v1.0.1, 09 v1.0.2).

## Contract
Optional section fields (strings; absence = unchanged template defaults):
- `mediaPlaybackRate`: 0.25–2.0 in increments of 0.05; default browser speed 1.0. Set through the image inspector when video is selected.
- `mediaFit`: cover / contain.
- `mediaFocus`: nine anchor positions.
- `mediaOverlay`: 0–80 in increments of five; additional media brightness reduction, retains the template's existing gradient.

Empty value resets an optional field to template default. Existing media source fields, static/slideshow/video selector, 4/6/8/10 second slide interval, poster/fallback, autoplay/muted/loop/reduced-motion logic and media library are retained. No project migration or file rewriting on upgrade. The common `designer/core/universal-media.mjs` validates editor inputs and projects the same data attributes/CSS/JS in preview and public homepage. Publication adaptation occurs after existing structure validation and updates the public ZIP manifest; no template source is modified. Package allowlist includes the module.

## Verification
- 53 passed, 0 failed, 2 skipped in the focused regression run (QA log `v1.0.51-media-regression.log`). Skipped: older Analytics module fixture not configured and native Sharp missing.
- Actual source rendering from all five updated dynamic template ZIPs for their enabled home locales, text structure validation before/after applying media attributes, manifest validation, static/slideshow/video modes, preview HTML, and unchanged defaults.
- Chromium: actual Cinematic Estates WebM played at 0.75x, computed fit/focus/darkening verified at 390 and 1280 px. This browser test isolates the media settings runtime; existing video autoplay controller is covered by separate event simulation tests. See `v1.0.51-media-browser.log`.
- Full Astro production build, actual Electron/Windows UI/install and live server publication not run. Slideshow runtime/preview behavior is unchanged and must be unified as part of phase 2 if needed. New fields are scoped to supported dynamic home heroes; other section types and the static template capabilities have not been enabled.
