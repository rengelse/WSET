# WSET declarative layout v1 — WSET 1.0.52+

The portable `wset-template-v1` descriptor may declare a `layout` object. In both `project/template.json` and `wset-project.json.template`, the descriptor must be identical. A new property template no longer needs a registered ID or a trusted legacy `rendererProfile`. A layout and rendererProfile are mutually exclusive. New layouts use the shared `cbpm-astro-v1` engine; this is not an arbitrary HTML importer or plugin system.

All fields are required; unknown fields are rejected. Example of a new combination (not a legacy profile):

```json
{
  "version": 1,
  "mode": "dynamic",
  "lightHeader": true,
  "heroMarker": "example",
  "markerAfterClass": false,
  "actions": false,
  "heroArrangement": "editorial",
  "discovery": "rail",
  "discoveryClass": "example-discovery"
}
```

| Field | Allowed values |
| --- | --- |
| version | 1 |
| mode | classic, slideshow, dynamic |
| lightHeader | boolean; use uploaded light-background logo |
| heroMarker | empty string or lowercase CSS/data attribute token (max 48 characters) |
| markerAfterClass | boolean; legacy attribute ordering; only slideshow with marker |
| actions | boolean; adds services/contact links, only slideshow |
| heroArrangement | standard, editorial; editorial requires dynamic |
| discovery | none, rail, filter, map; non-none requires dynamic |
| discoveryClass | empty string or lowercase CSS class token, max 48; only with discovery |

Classic does not support the extra homepage controls; its other layout fields must be false/empty/standard/none. Dynamic supports video and slideshow; discovery controls are separately derived from declaration. `map` uses the existing map component. Core owns markup generation, editing bindings, safe value validation, media, text, module and publication security. The template owns CSS, assets, default content and declared composition. Public source must call the shared `universalLayout` from `src/lib/universal-layout.mjs` with the same descriptor layout, using the contract-compatible base renderer and browser assets. It must supply appropriate CSS/JS/API components for its chosen primitives. Keep all stable content and section IDs. Test annotated preview and actual output, including design binding validation. Merely declaring a layout does not certify the archive's published code.

No imported JS executes in the Electron preview Node process. The existing explicit build-trust approval for actual Astro source remains mandatory. Unknown engines and invalid declarations are rejected. Unknown new identities do not receive the universal Smart Assistant test-export approval automatically. Modules retain their own compatibility contracts. The old identities and profile aliases are handled via compatibility data and legacy policy only. Existing templates without layout still work, and a same-ID upgrade from legacy to the exactly equivalent declarative layout uses the existing staged update and rollback workflow. No automatic project changes. Subsequent declarative versions use existing content/build validation; a declarative project cannot silently downgrade to the old contract.

To migrate a supplied legacy template ZIP (not an existing customer project): `node scripts/migrate-template-layout.mjs input.zip output.zip NEW_VERSION`. The tool writes a new archive, replaces the homepage composition code with shared source, preserves default site data, assets and CSS, and adds the same layout declaration to both metadata files. Import the new ZIP into WSET 1.0.52+ and update existing projects through the existing transactional updater.

Scope: a shared property-page/section grammar and supported composable homepage layouts. Arbitrary new section types or markup engines still need an extension of the generic contract. This release does not yet enable video on static legacy layouts or all section types.

## Layout declaration v2 – WSET 1.0.53+

Set `layout.version` to `2` (all other fields and allowed combinations remain the same). The `mode` is **only a layout/composition primitive**: classic, slideshow and dynamic compositions now all expose image, slideshow and video capabilities. A classic layout with no explicit `nordicHeroMode` remains a single image; other compositions retain their previous default. The legacy property names are intentionally retained to avoid migrating customer data. Use `nordicHeroMode` (`static`, `slideshow`, `video`), `nordicSlide2`, `nordicSlide3`, `nordicInterval`, `dynamicVideo`, `dynamicMotion`, `mediaPlaybackRate`, `mediaFit`, `mediaFocus`, and `mediaOverlay` on the homepage template hero. Existing media files and customer values remain unchanged. No new template ID registration is required.

Use the exact shared `universal-layout.mjs`, `homepage-media-layout.mjs` and `hero-video-markup.mjs` from WSET's renderer library in the public source. The browser media runtime is the shared `designer/preview/hero-video.js`; include it once in the public `site.js` (remove any earlier slideshow or video controller). Append `designer/preview/hero-video.css` to the public CSS. Supply layout CSS for `.hero-image`, `.nordic-slide-controls` and, for dynamic compositions, `.dynamic-video`. For image-slot compositions the video also carries `.hero-image` to inherit image geometry; preserve overlap of the original image and video at all breakpoints. The original image remains the fallback. The editor supplies its own trusted copy of the same runtime. Media setting attributes and assets are added by WSET's publication adapter. No runtime is selected by a template ID. V1 templates remain supported without newly advertising capabilities their public source cannot render. Update to v2 using a new template version and the existing staged update; no automatic rewriting of customer projects. Only use the separate rollback operation to restore an earlier contract.

Scope of this contract: homepage template hero slots. Other media slots (such as logos, galleries and content sections) retain their existing contracts. No arbitrary code execution is permitted in the editor process.
