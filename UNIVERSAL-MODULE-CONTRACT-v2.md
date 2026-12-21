# WSET Universal Module Runtime – contract v2 (1.0.57)

Builds on the v1 contract in UNIVERSAL-MODULE-CONTRACT-v1.md. Existing signed v1 JS/CSS modules and legacy adapters remain supported. The host does not need an ID registry entry or new source build for a new conforming module. New platform capabilities outside this contract still require a host update.

## Package and manifest

Use `modules/<id>/module.json`, `signature.json`, listed JS/CSS resources in `assets/`, optional `runtime/logic.wasm` and optional listed `backend/*.php`. The Ed25519 signature covers the exact inventory. A publisher must be explicitly trusted for the module ID. PHP versions additionally require content-bound, version-specific approval before selection. Import alone never executes a module. The existing `scripts/sign-module.mjs` signs both contracts.

Example v2 manifest (without optional executable components):

```json
{"schema":"wset-universal-module-v2","contractVersion":2,"id":"example-runtime","version":"1.0.0","name":"Example runtime","description":"Independent lifecycle extension","icon":"puzzle","settings":[{"id":"label","label":"Label","type":"text","default":"Hello"}],"assets":[],"permissions":["package.write.public","report"],"hooks":{"generate":[{"op":"emit-json","scope":"public","name":"content.json","fields":["label"]}],"afterPublish":[{"op":"report","message":"Publication committed"}]}}
```

### Lifecycle

| Event | When | Permitted operations |
|---|---|---|
| `beforeGenerate` | After validation of saved project, before renderer | report, require-setting |
| `generate` | After existing renderer/module stages, before Website Security | All operations |
| `beforeValidate` | After Website Security, before final manifest/routes validation | report, require-setting, require-file, count-files |
| `beforePublish` | After archive digest/plan verification, before direct transfer | report, require-setting, require-file, count-files |
| `afterPublish` | Only after successful managed publication commit, no recovery | report, count-files |

Hooks run in sorted module-ID order; operations run in manifest order. During `generate`, the current module's assets and backend files are staged before its hooks run; references to later modules are not supported. Failure aborts generation or prepublication. Generation changes are staged in copies, and host transaction/rollback protections remain. After-publication checks cannot undo an already committed transfer. Counts after publication refer to the checked deployment package, not a fresh remote inventory. Manual FTP does not trigger the latter two hooks. Activation and version selection remain explicit host actions, not programmable callbacks.

`permissions` must match the union of required static permissions, optional runtime permissions plus `runtime.wasm`, and optional `website.php`.

| Operation | Required permission | Arguments |
|---|---|---|
| `report` | `report` | `message` (plain text, up to 240 chars) |
| `require-setting` | `settings.validate` | `id`, `equals` (typed setting value) |
| `require-file` | `package.inspect` | `scope`, `path` (public path; own private JSON filename only) |
| `count-files` | `package.inspect`, `report` | `scope` (public package or own private namespace) |
| `emit-json` | `package.write.public` or `package.write.private` | `scope`, `name` (safe `.json` filename), either `fields` (setting IDs) or `value` (bounded JSON data) |

Writes only occur in generation, under `assets/wset-modules/<id>/` or `app/wset-modules/<id>/`. The JSON envelope is `schema`, `module`, `scope`, `values`. No overwrites, arbitrary file reads, raw HTML, shell execution, or file paths from settings. Max 20 rules per event, 60 static rules total; literal JSON limited to 16 KiB, 200 nodes, depth 6. **All settings are public.** Do not put passwords, tokens, secrets or personal data in these settings, the module package, or reports. Private generated JSON is private in deployment location only, not a secret store. Generic credential provisioning is not implemented.

## Optional program runtime

Add `"runtime":{"file":"runtime/logic.wasm","phases":["generate"],"permissions":["report","package.write.public"]}` and add `runtime.wasm` and the declared permissions to the top-level permission union. WebAssembly runs in a host worker with no OS/network imports; only `env.memory` is allowed. Export exactly `run(inputPtr,inputLen,outputPtr,outputCapacity) -> i32` (byte count). 8 pages/512 KiB fixed memory, input offset 131072, output offset 262144, max input/output 32768 bytes; reserve these regions. Input is UTF-8 JSON `{schema:"wset-wasm-input-v1",phase,settings,committed}`. Output is UTF-8 JSON array of at most 20 operations, validated against the same rules and the runtime's own permissions. Module file max 256 KiB; bounded table, no start function or defined memory, 1.5 s execution budget including worker startup, termination on timeout. The module gets no archive contents, secret stores, IPC or general network access. It can compute and emit bounded JSON through host operations. Worker/engine restrictions are not a guarantee against runtime vulnerabilities.

The `tests/fixtures/universal-runtime/logic.c` example and compiled WASM are reproducible with clang: `clang --target=wasm32 -nostdlib -fno-builtin -O2 -Wl,--no-entry -Wl,--import-memory -Wl,--initial-memory=524288 -Wl,--max-memory=524288 -Wl,--strip-all -o logic.wasm logic.c`. Neither clang nor a new dependency is required to run compiled modules.

## Optional website PHP backend

Add `"server":{"files":["backend/status.php"],"endpoints":[{"name":"status","handler":"backend/status.php","methods":["GET"]}]}` and add `website.php` permission. Up to 20 flat PHP files and 10 endpoints, explicit GET/HEAD/POST only. Code goes outside the webroot into `app/wset-modules/<id>/`; the host generates the public wrapper at `api/wset-modules/<id>/<name>.php`, with a method check, no-store and nosniff headers. No PHP is run by WSET on import or generation. On a PHP-enabled webhost the backend runs with the site's PHP permissions; it is **not sandboxed**. The module author must implement authorization/authentication, CSRF, input validation, rate limits, safe errors and secrets management as needed. Approve only reviewed, trusted source; each signed content/version requires its own approval. No installation scripts, server services or server configuration. No promise of universal compatibility on non-PHP hosts. Browser resources are only automatically injected into static HTML pages (as in v1).

Managed publication's existing ownership manifest handles removal of old owned public and private resources only when hashes match; manual upload requires controlled cleanup. A signature verifies integrity/provenance, not the security of published browser or PHP code.

## Reports

Generation, prepublication and committed-postpublication records are structured and kept locally under WSET userData `universal-module-reports/`, keyed by project hash and stage, never included in Publish/Backup. The report is the latest saved result for that stage, with timestamp and exact module references; it is not proof of current live behavior. Dynamic report panels are the next release. Rejected rules produce host errors. No arbitrary report HTML.

## Compatibility

Existing modules and templates remain unchanged. Contract v1 continues to import; the previous Website Security protocol remains usable. Version changes may require updated project settings if a new manifest changes their schema. General credential vault access, controlled HTTP host APIs, background jobs, custom renderer UI and legacy-module migration are outside v2 and must be introduced via reviewed host contracts, not arbitrary desktop execution.

WSET 1.0.58 adds the optional signed UI extension documented in [UNIVERSAL-MODULE-UI-CONTRACT-v2.md](UNIVERSAL-MODULE-UI-CONTRACT-v2.md). Existing manifests remain valid.

## WSET v1.0.63 optional finalization extension

`hooks.finalizePackage` (also an allowed `runtime.phases` value) executes once per active module in deterministic module-ID order after all modules' assets, PHP wrappers and `generate` hooks have completed, before the legacy production-protection stage and final read-only validation. Modules are rechecked against signed files and publisher/backend approvals. Any failed finalization aborts generation; no partial finalization is committed. Existing generation reports include `finalizePackage` records. New hooks are not accepted by older WSET versions; existing packages need no modifications.

The `package.inspect` permission allows `require-file`, `require-absent-file` and `count-files` in finalization. File paths are exact public ZIP paths, or names inside the current module's private namespace. `emit-json` can run in `generate` or `finalizePackage`, with the existing explicit public/private write permission. It may only create a new JSON file inside the module's own namespace, never overwrite a file. Public hashes are updated automatically; private files stay outside the webroot. No arbitrary JS, OS commands, external HTTP, cross-module writes or secret access is added. `beforeValidate` and publish hooks remain read-only with respect to packages.

Example fragment (include only used permissions plus those required by other hooks, runtime or UI):

```json
{
  "hooks": {
    "finalizePackage": [
      {"op":"require-file","scope":"public","path":"index.html"},
      {"op":"require-absent-file","scope":"public","path":"debug.json"},
      {"op":"emit-json","scope":"private","name":"ready.json","value":{"ready":true}},
      {"op":"metric","key":"ready","value":1}
    ]
  },
  "permissions": ["package.inspect","package.write.private","report"]
}
```

This is a bounded assembly/inspection capability, not a general package-rewriting or native execution interface.

## WSET v1.0.64 optional capabilities

See [UNIVERSAL-MODULE-CAPABILITIES-v2.md](UNIVERSAL-MODULE-CAPABILITIES-v2.md) for user-approved HTTPS metric reports, encrypted local credentials and hash-checked namespace-scoped JSON replacement. These extensions preserve older contracts and do not grant arbitrary desktop execution or whole-package modification.
