> WSET 1.0.52: Historical compatibility contract. New templates should use [TEMPLATE-LAYOUT-CONTRACT-v1.md](TEMPLATE-LAYOUT-CONTRACT-v1.md). The per-template renderer implementations described below have been replaced by shared layout components and legacy compatibility data.

# WSET trusted renderer profile extension (v1.0.23)

## Scope

The existing `wset-template-v1` manifest and contract version 1 remain valid. Existing registered template identities keep their current renderer and behaviour. WSET's executable adapters remain editor-owned. This extension is for compatible variants of the existing `cbpm-astro-v1` property engine, not arbitrary new engines or executable plugins.

A new template identity may explicitly choose a trusted renderer profile. For example, a variant of Nordic Modern can declare the following in `project/template.json` and the archive's `wset-project.json` `template` member (the descriptors must agree):

```json
{
  "schema": "wset-template-v1",
  "contractVersion": 1,
  "id": "property.example-nordic-variant",
  "name": "Example Nordic variant",
  "category": "property",
  "subcategory": "property-management",
  "templateVersion": "1.0.0",
  "engine": "cbpm-astro-v1",
  "rendererProfile": {"id": "property.nordic-modern", "version": 1}
}
```

The profile contains exactly `id` and `version`. Only an existing, editor-owned property renderer may be selected. There is no fallback for unknown identities without an explicit valid profile, no URL or entry point, and no imported JavaScript module execution in WSET Core. An existing registered identity cannot remap itself, and a newer version of an alias cannot change its renderer profile under the same identity. Use a separate template identity and the existing reviewed migration flow. Imported template source, assets and build output must actually implement the selected profile; a manifest is a declaration, not a proof of equivalent rendering. Existing import and content-bound build approval checks remain mandatory. A wholly new layout implementation or engine still requires a trusted adapter in Core.

The editor derives capabilities from the selected trusted adapter: static hero, slideshow, homepage property search, video, motion, featured listings, property areas and (for the interactive profile) homepage property map. The capabilities select relevant UI controls and guard the applicable editor commands. A template cannot add capabilities by declaring an arbitrary list in its manifest.

## Module and AI compatibility

Module adapters remain Core-owned. The module library is not an executable plugin system. Imported modules are not automatically assigned or activated. Project assignments use exact version and checksum references. For a concrete template descriptor, compatibility includes trusted renderer resolution, not just the engine string. Unsupported modules still require an explicit Core adapter and reviewed deployment contract.

Universal assistant **test export**, using Smart Assistant 2.0.0, is now allowed for the ten existing renderer identities. The older approved versions 1.9.18-module.32 and 1.9.19-module.33 remain approved only for Mediterranean Premium. New alias identities are restricted to legacy compatibility mode pending separate verification. The private runtime and public presentation remain separate; only published route/content evidence and supported capabilities are exported. Direct FTP/SFTP website publication of a universal test export remains blocked. The live API, database, catalogue and production hosting must be tested independently.

The project can explicitly select `smartAssistant.industry` independently of the template category: real-estate, business, craft, travel, restaurant, hospitality, automotive, commerce. `auto` clears the override. An absent field preserves the previous category-derived behaviour. An explicit real-estate adapter still requires the property engine/category and an appropriate industry; incompatible combinations fail closed at export. The generic adapter does not acquire restaurant menus, commerce catalogue or other industry-specific data just by changing this field. No project or module is silently migrated.
