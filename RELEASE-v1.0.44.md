# WSET v1.0.44 – Hero Video Standardization

Scope: only hero video in dynamic templates 06–10. Existing static images, slideshow, project content, navigation, analytics and cookie behavior are not changed.

- Shared validated hero video markup across five editor renderers and five standalone template renderers. Muted, playsinline, loop, autoplay; local MP4/WebM source attached only when permitted.
- Shared playback controller in editor preview and identical controller in each published `public/site.js`. No visible hero playback button, no synthetic click. Editing mode remains paused; preview and gallery play automatically when allowed, also at mobile widths.
- Restore playback on return to a visible tab; respect reduced motion, data saver and configured motion off. Keep original image visible when video cannot play. A discreet footer background-motion toggle provides keyboard-accessible control outside the hero, for the current page session.
- Import the five newer same-ID template archives into the WSET template library. Use the existing staged template update for each existing project, then regenerate and publish. Updating WSET alone changes only the preview, not the older project's published code. Mal 09 retains its static-image default; select video in WSET to use the new behavior.

Validation: five template project validators passed; eight existing template tests passed; 31 WSET targeted tests passed, seven skipped because other template archives were not supplied. Includes five real archive imports and preview HTTP tests and four new controller tests (simulated media API). Browser end-to-end playback not verified: this environment blocks local Chromium navigation. Windows installer and full Astro publication not built in this environment (installed Node v22.16.0 is below project requirement v22.23.4). Existing library preview PNGs retained; live gallery rendering is updated.
