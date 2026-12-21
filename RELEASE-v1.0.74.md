# WSET v1.0.74 – Furniture Preview & Export Parity

**Base:** WSET v1.0.73. This is a focused compatibility release for the eleven CBPM website templates with Furniture & Media Integration.

## Changes

1. Designer's built-in furniture catalogue renderer now matches the shared product presentation used by all eleven updated website templates: listing contents preview, room-by-room products, quantity, optional photos, descriptions, and optional unit price, with translated Norwegian/English/Spanish labels. The room contents tab opens first whenever products exist; the About, Gallery, Options, Delivery and FAQ views remain available. No fake data is added.
2. The export-time organizer copies shared photos into each relevant package folder and rewrites each **package detail** route to its own structured copy while retaining legacy shared URLs for collection cards, public API and other consumers.
3. If any furniture package is linked to a property, compatibility aliases are preserved for PHP property snippets which may contain encoded image references.
4. Custom furniture page slugs are supported by entity-specific route detection.
5. Manual new-property media and dynamically sourced XML property behavior remain unchanged.

## Compatibility

- Upgrade the editor to v1.0.74 and each of the 11 templates to its matching Furniture & Media release.
- Full template archives are intended for **new sites**. The included `project/website.json` contains an empty furniture catalogue.
- Template patches **exclude `project/website.json`**, preventing modification of existing sites' imported furniture catalogue, property data, and preferences.
- The separate `CBPM Furniture Demo Collection v1.0.0` ZIP remains optional and can be imported in WSET; there are no hardcoded demo furniture packages in template starter data.
- The WSET public export and standalone template export both stage `/assets/furniture/<package-id>/...` with legacy aliases preserved where required. Direct FTP/SFTP publication consumes WSET's finalized archives and manifest.

## Tests

- WSET regression suite: 493 pass, 0 fail, 155 skipped, 648 total.
- Four new export and preview integration assertions, plus existing WSET v1.0.73 media tests, pass.
- Template test suite: all eleven templates pass validation and three new independent tests each; Coastal Air's existing 40-test suite passes.
- Manual integration fixture: four imported demo packages, 33 listing pages and 33 detail pages rendered and checked in Norwegian, English and Spanish across eleven templates.
- Standalone export + second WSET host publication transformation tested with shared and property-linked media and product images.

**Not verified:** Actual Windows/Electron UI, production Astro build with dependencies, remote PHP hosting, or live FTP/SFTP publishing. These remain required checks before live rollout.

## Navigation parity

Both WSET's internal preview and the updated templates hide the public furniture navigation item until at least one package is published; the catalogue remains editable in WSET irrespective of publication state.
