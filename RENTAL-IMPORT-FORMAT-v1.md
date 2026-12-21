# WSET Universal Rental Catalogue v1

## Scope and deployment
WSET 1.0.135 establishes data and private storage only. It does not add the rental editor, a server catalogue reader, public image endpoints, booking, live availability, or change any template. MAL-12 1.0.52 continues to render its current demo implementation until the separate dynamic catalogue integration. No existing sales or furniture feed is migrated.

WSET's normal website generation creates the following empty private directories, with no rental records included. Direct website transfer uses its existing preserve policy for these directories. Older website ZIPs with no rental namespace remain accepted.

```
storage/imports/Property/Rentals/
  rentals.json                    # canonical separate catalogue snapshot
  images/RNT-001/01.webp
  images/RNT-002/01.webp
  documents/RNT-001/              # reserved; empty in this release
  floorplans/RNT-001/              # reserved; empty in this release
  videos/RNT-001/                  # reserved; empty in this release
```
All catalogue data stays outside www/public/public_html. Media IDs are stable, not names or slugs. Each rental's image paths must point into its own ID folder. No arbitrary local paths, external image downloads, or untrusted SVG are supported in v1. Do not put the separate catalogue ZIP in the public webroot. The private demo upload ZIP is relative to the account root above the webroot; extract only its `storage/imports/Property/Rentals/` subtree. It is a complete fictional snapshot for a test account, not a merge with a live catalogue. Never overwrite an existing real catalogue with demo data. Do not publish a live listing from these samples.

## Source format
Input folder or data-only ZIP: one `rentals.json` or `rentals.xml` at root, with `images/<id>/<file>.webp|png|jpg|jpeg|avif`. A loose folder can contain both example manifests if the caller explicitly chooses which one to read; a source ZIP must have exactly one. There are no external supplier adapters yet. XML supports the defined WSET format only; arbitrary vendor XML is not automatically mapped. XML and JSON are normalized into the same versioned JSON projection. See `examples/rental-import-example.json` and `.xml` (manifests only). A source ZIP differs from the private deployment ZIP, whose filenames include the complete private deployment path.

Required record fields: stable `id`, `slug`, `reference`, explicit boolean `isDemo`, `status` (`published`, `draft`, `disabled`), `title` and `description` language objects, `type`, `town`, `province`, `country`, `guests`, `beds`, `baths`, `areaM2`, `price` (`currency: EUR`, `unit: night`, `from`), `media` (`cover`, `gallery`), `amenities` (stable codes), optional localized `houseRules`. Locale keys are not restricted to the editor's three languages. Values are plain text; future consumers must escape them when rendering. No dates, booking state, payment information or availability fields are accepted. Only published records and referenced media are included in the separate export. A valid empty catalogue is allowed. No date-level availability is inferred from catalogue presence or status. Demo status is retained explicitly.

## Foundation API
`designer/core/rental-catalog.mjs` exports the manifest parser, normalization, safe folder/ZIP readers, private-files builder, and deployment ZIP builder. Inputs are bounded, duplicate identities rejected, archive entries checked with the existing WSET archive reader, and image paths and basic signatures validated. This is not a complete image decoder/optimizer. The functions do not write to the active WSET project or server. The source-only utility `npm run rentals:prepare -- <source-folder-or-ZIP> <new-private-output.zip> [rentals.xml]` validates and writes a separate archive without overwriting an existing output file; it is not an installed WSET UI feature. JSON is the default for folders. No extra runtime is needed beyond the existing WSET source/build environment.

## Testing and next step
`npm run test:rentals` runs the focused contract and packaging tests. The next phase (MAL-12 1.0.53 plus shared runtime/Preview integration as needed) connects the private data to the existing layout, with safe public image serving and equivalent Preview. Rental administration and booking are separate later work. The real webhotel, direct rental FTP upload from WSET and full Windows application have not been tested or implemented in this phase.
