# Optional v2 capability extensions (WSET 1.0.64)

Existing v1/v2 manifests remain valid. New features below require WSET 1.0.64. Older hosts reject unknown operations or permission fields. Sign the entire package and approve its publisher as before. Neither module import nor lifecycle hooks initiate network requests. No additional server software, dependencies, native module runtime or global UI changes.

## Manual HTTPS report

Use an optional `http` member on a `ui.actions` entry. The action must have `operations: []` and `runWasm: false`. Example fragment (in an otherwise valid signed module manifest):

```json
{
  "permissions": ["report", "network.https.report", "secrets.bearer"],
  "ui": {
    "actions": [{"id":"read", "label":"Hent rapport", "operations":[], "runWasm":false,
      "http":{"url":"https://reports.example.com/metrics", "auth":"bearer", "metrics":[{"key":"visits", "path":["data","count"]}]}}],
    "panels": [{"id":"report", "title":"Rapport", "source":"action:read", "blocks":[{"type":"metric","key":"visits","label":"Besøk"}]}]
  }
}
```

For an unauthenticated report, use `auth: "none"` and omit `secrets.bearer`. All used permissions must be declared, and unused permissions are rejected. URLs must be exact canonical HTTPS URLs with a public DNS hostname, standard port, no user info or fragment. No module-selected URL at runtime, no custom headers, no POST, no redirects, no localhost or private address access. The host resolves IPv4, rejects mixed/nonpublic DNS answers, pins the accepted address for TLS with hostname validation, sends one GET, requires HTTP 200 and JSON, caps the response at 256 KiB and the total operation at 8 seconds. IPv6-only endpoints are not supported. The host extracts only signed-declared finite numeric values at up to 12 explicit object paths, never provides the response to WebAssembly or a module script, and never records response bodies or keys. The remote service is responsible for implementing safe read-only semantics and authentication.

Each call requires user confirmation of the exact destination and module version. A bearer key can be saved/deleted in the panel. It is encrypted with Electron safeStorage (fails closed if unavailable or Linux basic_text), stored under application userData, keyed to project ID and root, module ID, version, archive checksum, action and URL. No key appears in website settings, generation inputs, reports, Publish, Backup, or module code. Only the main-process broker uses it. Key replacement/removal invalidates the related visible report; a new version requires a new key. Old version keys can be removed by selecting that version and deleting the key. Local OS-user compromise and trusted legacy native code are outside this isolation guarantee. No automatic post-publication HTTP calls and no general secret access.

## Atomic, namespace-scoped data transformation

A `finalizePackage` action may replace a previously generated JSON resource in its own public or private namespace, with an exact SHA-256 precondition and the corresponding `package.transform.public` / `package.transform.private` permission. Example:

```json
{"op":"replace-json","scope":"public","name":"result.json","expectedSha256":"<64 lowercase hex digits>","value":{"ready":true}}
```

Only a valid existing `wset-module-data-v1` record owned by the same module and matching its scope is accepted. Cannot replace settings.json, other modules' assets, site HTML, code, or private host files. The same bounded JSON rules as `emit-json` apply. Public manifest hashes are updated; the stage commits only if all modules succeed. No transformations in read-only hooks. An approved WASM runtime may declare the same permissions and return validated operations.

## Scope of independence

These extensions expand the universal contract. They do not implement arbitrary local native code execution, dynamic HTTP URLs, generic authenticated request bodies, arbitrary package rewriting, or the complex legacy adapters' functionality. The four existing legacy modules still use their signed-release ABIs and host compatibility adapters. No existing module package or project settings require migration for this release. Full replacement of legacy adapters has not been accepted or claimed.

## WSET 1.0.184

See `UNIVERSAL-SEARCH-PUBLICATION-v1.0.184.md` for the optional late publication hook and restricted search-publication capability.
