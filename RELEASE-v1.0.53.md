# WSET 1.0.53 – Universal Media Capabilities

All ten external templates are upgraded separately to layout declaration v2. Homepage hero media capabilities no longer depend on layout composition. Single image, slideshow and video are supported by all v2 declarations, including new IDs. Existing v1 projects keep their current rendering contract until explicitly updated. Default media, assets, content and server code are unchanged. Template versions are bumped; staged update/rollback and design validation are retained.

Shared browser video and slideshow runtime: `designer/preview/hero-video.js` and `.css`. Static-style video inherits existing image geometry; dynamic-style video uses the existing placement. Slideshow now inserts layers in the original image's parent, including editorial media. Existing footer video motion preference and reduced-motion rules remain. No new hero video start/stop button. Media settings continue to be projected by the shared publication adapter.

Install WSET 1.0.53 and import the ten individual template archives from the separate pack. Update existing projects through WSET's template update function. Existing content-section and gallery media support is unchanged. Full Astro production build and Windows installer must be verified in the target environment.
