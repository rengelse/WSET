# WSET v1.0.69 — Furniture Demo Publishing

- Added `isDemo` as an independent package attribute, compatible with `published`/`draft`/`archived` status.
- Added explicit "Legg til demopakker" and "Fjern demopakker" actions in the furniture workspace.
- Seeding appends 4 fictional, localized packages with gallery, room contents and illustrative prices; it never overwrites customer packages.
- Source images are existing template assets. Demo packages are published but labeled **DEMO** in both Designer and website templates.
- Export-safe: demo marker is included in public projection; supplier contact data remains private.
- The new template ZIPs include demos from the start. Existing customer projects opt in via WSET; patches never replace website.json.
- Important: demo photos, items and prices are fictional, not a supplier offer. Remove demos when going live with real catalogue data.
