# Universal Template Decoupling – renderer ABI v2

Status: development candidate; real WebAssembly acceptance is mandatory and not yet passed.

WSET discovers a template's source graph from its descriptor and validates the supported renderer ABI. New templates declare `renderContract: {version: 2, runtime: "isolated-js"}` in `project/template.json`. Existing reviewed manifests and version-1 contracts can be discovered without a Core renderer ID registry. The graph starts at the supported engine entry points under `src/lib/`; static relative module imports only, with bounded graph size and restricted built-ins. Unsupported contracts are rejected, not silently executed in Node. Older undeclared templates retain the compatibility renderer and are not guaranteed native parity.

A template owns layout, routes, supported website locales and available functions; the project owns activated pages and locales. The WSET UI locale is independent. Optional property and furniture functionality must not be required for every template. The existing generic furniture catalogue content projection and editor annotations remain WSET layers. Native shell parity is checked during publication. The contract is for the supported CBPM renderer engine, not arbitrary Node or Astro applications.

Production rendering uses a fresh QuickJS WebAssembly guest with limits on memory, stack, execution time and bridge traffic. The bridge exposes selected pure string/number/URL operations; the guest receives projected JSON, not host objects. No Node VM fallback is allowed. SHA-256 source fingerprints detect changes after binding; they are not digital signatures or proof of publisher identity. Import or updating a compatible template binds a new graph without changing Core. Existing legacy layout compatibility data remains, but the former bundled renderer registry is removed.

Scope of isolation: the renderer graph only. The existing Astro production build executes trusted template build code after explicit trust confirmation and is NOT sandboxed by this change. Browser-side template scripts, PHP/server runtime and installed Electron application require separate acceptance and security review. Do not treat the source graph controls alone as proof of end-to-end isolation.

## Acceptance gate
Install dependencies using supported Node (>=22.23.4). `npm run verify:renderer` requires the actual QuickJS runtime and external fixtures:
- `WSET_V117_TEMPLATE_ROOT`: directories `01`, `02`, `03`, `12`, with the respective extracted release sources.
- `WSET_V117_ARCHIVE_ROOT`: directory containing the four original ZIPs (v1.5.8, v1.1.8, v1.2.9, v1.0.42).
- `WSET_V117_STATIC_ROOT`: corresponding directories containing generated structured static previews (run each template's `scripts/build-structured-static-preview.mjs`).

Run the gate, full `npm test`, Windows packaging and functional publication acceptance. No source fixture harness counts as runtime security verification. The current environment cannot resolve the pinned runtime dependency from npm and lacks a supported Node version. In the absence of QuickJS the renderer fails closed. Do not deploy as production before the real gate passes, including testing all four templates, unknown ID, changed renderer, optional features, security/resource constraints and actual preview/publish.
