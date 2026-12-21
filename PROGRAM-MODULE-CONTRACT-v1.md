# WSET Program Module Contract v1 (WSET 1.0.29)

## Scope and lifecycle
One module catalogue, one ZIP import workflow, two trusted adapter scopes: `website` (Smart Assistant, per-project, publication integration) and `application` (Translation Engine, global to the workspace, never selected as a project or website publication module). Scope is assigned by the Core adapter, not by untrusted presentation metadata. An imported version is immutable by convention and verified by archive SHA-256 plus per-file hashes. Import never selects a program version. Explicit selection stores an exact `{id,version,checksum}` in `Modules/translation-engine/active.json`; clearing writes `null`. This pointer is separate from Smart Assistant's existing legacy selection and from `Settings/wset-translation.json`. Selected versions cannot be retired; unused versions can be retired and restored without deleting bytes. Discovery is read-only, and approval rechecks the archive digest. Paths and payloads are checked using the existing portable archive parser and safe file resolver. The checksum provides integrity relative to the stored receipt, not authentication against a hostile user who can modify both receipt and data.

## Translation Engine package format (declarative profile)
Exactly two files, in one ZIP:

```
modules/translation-engine/module.json
modules/translation-engine/translation.json
```

`module.json`:

```json
{
  "schema": "wset-program-module-v1",
  "id": "translation-engine",
  "version": "1.0.0",
  "contractVersion": 1,
  "adapter": "ollama-translategemma-v1",
  "scope": "application",
  "deployment": "local-only"
}
```

`translation.json`:

```json
{
  "schema": "wset-translation-profile-v1",
  "provider": "ollama-translategemma",
  "models": ["translategemma:4b", "translategemma:12b", "translategemma:27b"],
  "defaultModel": "translategemma:4b"
}
```

Unknown keys, unknown module/adapter IDs, conflicting scope, unsupported models, duplicated models, invalid defaults, extra files, executable files, external endpoints and commands are rejected. Program data files are capped at 256 KiB. New program adapters must be implemented and reviewed in Core; imported archives cannot declare arbitrary executable entrypoints. `selectedProgramModule` returns verified profile data for later integration. No imported code is executed and this release does not install Ollama, download models or activate a provider based on program selection.

## Version 1.0.29 runtime boundary
The import contract remains declarative, with exactly two JSON files. WSET ships the separately maintained Translation Engine 1.0.0 source as a reviewed host dependency in `designer/runtime/translation-engine/`, not as a preinstalled module or an executable extracted from an archive. Core compatibility exports only delegate to this runtime. `translation-module-service.mjs` verifies the exact selected reference and supported version before creating a single runtime, blocks requests without a valid selection, serializes translation, status, configuration and selection changes, and closes the owned runtime before switching. Model choices are restricted to the validated profile. No fallback to the formerly unconditional engine. Program configuration uses the existing `Settings/wset-translation.json` file; no migration of Ollama storage. The configuration dialog is opened only from the module card. There is no entry in application settings. Website language editing and published translations remain independent of module selection.

This version supports the bundled runtime version 1.0.0 only. Later declarative profiles can be imported but do not activate unsupported runtime versions. Independent delivery of executable runtime updates still requires a reviewed host update or a separately designed authenticated runtime-loading mechanism. Do not execute arbitrary files from imported ZIPs. The runtime remains a trusted host dependency, not an installed user module until its declarative module is imported and selected. Windows, actual Ollama inference and hardware-specific lifecycle remain acceptance requirements.

## Compatibility
Smart Assistant's existing manifest, project binding, publication restrictions, and older receipts retain their established behavior. Program version selection does not modify website.json or alter the export's assistant selection. The same global catalogue renders both cards in the existing grid; no new categories or navigation. Both manual import and approval of discovered ZIPs use the generic import dispatcher. Existing program settings are reused in place and downloaded Ollama models are not migrated or removed.


**WSET 1.0.30:** Contract v1 remains supported. For separately approved runtime packages, see [contract v2](PROGRAM-MODULE-RUNTIME-CONTRACT-v2.md).
