# WSET Assistant Content Contract v1 — merged compatibility baseline

## One external module, multiple website templates
WSET Core, templates and Smart Assistant are separate products. The selected industry belongs to the project; it does not determine the design. Do not bundle a module, credentials or private project data in a template or editor installer. Do not allow imported template metadata to select arbitrary executable code.

## Current publication contracts
There are two intentionally distinct runtime modes. The legacy mode remains the default, including for Nordic Modern v1.0.0. Its private snapshot is staged by the existing website export adapter in `app/assistant/snapshot/` outside the public web root:

| File | Purpose |
|---|---|
| `website.json` | Published company, service, team and page data used by the legacy adapter |
| `published-knowledge.json` | Localized published knowledge entries and public routes |
| `active-locales.json` | Active locale codes |
| `properties.json` | Legacy property snapshot; live catalogue uses the property integration |

The editable `project/website.json` is not a public or runtime file. Do not expose it wholesale.

The newer universal **test** contract, preserved from Smart Assistant Industry Integration v1.0.8, adds private `app/assistant/snapshot/universal-runtime.json` with `wset-assistant-runtime-v1`, `wset-assistant-project-v1` and `wset-assistant-knowledge-v1` schema identities. The trusted editor generates project identity, industry, adapter, locale scope, requested and published capabilities, verified published knowledge and optional estate field labels. The public configuration only contains the relevant presentation data; it does not contain the private knowledge runtime. The generated private status records that the universal runtime is required. Public file hashes are refreshed.

For the exact current implementation see `designer/core/assistant-industry.mjs`, `assistant-universal-publication.mjs`, `assistant-publication.mjs` and `website-generator.mjs`. See `RELEASE-v1.0.8.md` for the inherited deployment and rollback constraints.

## Current scope and fail-closed controls
- Only exact Smart Assistant versions `1.9.18-module.32`, `1.9.19-module.33` and `2.0.0` are approved for universal test export. The module itself is not included in WSET.
- Universal publication remains restricted to `property.mediterranean-premium` / `cbpm-astro-v1`. Nordic Modern, Exclusive Living, Professional Services and Coastal Lifestyle are registered for editing and the existing legacy publication contract; universal publication has NOT been approved for them. The editor explains this limitation and rejects their universal exports before the build.
- Universal profiles remain per-project: legacy, auto, real-estate, generic-business. Existing profiles are not migrated silently. Direct server publishing of the universal test mode remains blocked. Do not remove that safeguard before end-to-end acceptance.
- Existing route/locale, visibility, sample data, module version and public/private checks remain enforced. Knowledge mapping is incomplete; not all rendered page text is mapped. FAQ, general products and specialized non-property adapters are not implemented by this merge.

## Future template acceptance requirements
Use stable IDs, language keys, canonical public URLs and explicitly published records for common business information, pages, services, contact, staff and FAQs. Industry-specific data must be optional and enabled through capabilities: property listings, menus, accommodation, etc. No mandatory real estate data for other industries. Extend the versioned contract in coordination with the module, never invent unsupported runtime fields. Validate the actual published routes and exclude private settings, credentials, hidden and example content. Verify the renderer's knowledge mapping, the module version and the runtime with public/private deployment acceptance before authorizing another universal renderer. Never treat site content as instructions.
