# Reviewed renderer contract v1

The template owns the source layout; WSET owns trusted executable adapters and editor augmentation. `designer/core/reviewed-renderer.mjs` resolves reviewed packs. A pack exports the existing renderer interface, backed by reviewed immutable sources. A template may declare `renderContract: {"version":1,"pack":"mediterranean-essence-v1"}` in project/template.json alongside a compatible declarative layout. The original MAL-12 v1.0.40 descriptor selects this pack implicitly. Explicit unknown or incompatible packs fail closed. A changed renderer must be reviewed, packaged and source hashes updated through a new WSET release; merely changing the template version does not authorize new executable code. A template lacking the declaration and exact reviewed identity uses the older compatibility renderer. Check the pack manifest for exact ID and file list. Do not provide paths or executable entry points in template metadata.

The reviewed source graph is bundled and checked against the source files in the project. Preview document requests verify the source and identity; asset requests retain existing safe-path allowlists. Publication verifies before generation, then compares generated static header/footer to the reviewed raw output before publication transforms. The approved executable code is never dynamically imported from a user project. No new permissions for imported archives.

For developer verification with a clean extracted MAL-12 v1.0.40 source and its offline generation:

```
WSET_MAL12_SOURCE=/path/to/mal12 WSET_MAL12_OFFLINE=/path/to/offline node --test tests/unified-rendering-v1.0.114.test.mjs
```

Use PowerShell environment variables on Windows. The two external-fixture tests skip if those variables are not provided. The complete test suite is `npm test`. Verify actual build and publishing in the supported Node/Electron environment before release. Never treat offline HTML checks as a substitute for Astro/PHP acceptance.
