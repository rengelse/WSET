# Program module runtime contract v2 (WSET 1.0.30)

The shared library accepts the original two-file declarative contract (v1) and the three-file runtime contract (v2). The v1 manifest schema identifier remains `wset-program-module-v1`; `contractVersion` is 2 for external runtime packages. The only approved adapter remains `ollama-translategemma-v1`.

A v2 package contains exactly these files under `modules/translation-engine/`: `module.json`, `translation.json`, `runtime.mjs`. Each is bounded to 256 KiB. The last file is a self-contained ESM payload (Node built-in imports only for the supplied release). The module library validates the structure, saves immutable version receipts and never executes code on import, sync, or selection.

Runtime resolution re-reads all three files using safe path access and validates the snapshot. The canonical release digest is SHA-256 of the UTF-8 JSON representation of an array of `[filename, SHA-256 of file bytes]` pairs, in this order: module.json, translation.json, runtime.mjs. WSET pins the exact released 1.0.1 content digest:

`70aa0f5be341f1a70cbf553de606e2141968bbee46c9e9a262225281fd342eef`

This is a content digest, not the raw ZIP digest. A changed receipt, ZIP repacking, or profile replacement cannot authorize different executable bytes. The approved in-memory bytes are imported directly; there is no second file-path read after approval. Approval is rechecked at the beginning of each operation. No runtime is invoked if there is no explicit compatible global selection. The same service controls settings, startup preload, model downloads, cancellation, tests, website texts and property description translation.

## Independent compatible releases
For a later release that preserves contract v2 and its API, a trusted maintainer can supply the independently verified canonical content digest. The workspace owner may add it to `Modules/translation-runtime-trust.json` in the workspace root. This file is deliberately not accepted as a module ZIP member and is not automatically created or updated by imports. Example structure (replace the example with an actual verified release digest):

```json
{
  "schema": "wset-translation-runtime-trust-v1",
  "releases": [{"version": "1.0.2", "sha256": "REPLACE_WITH_VERIFIED_64_HEX_DIGEST"}]
}
```

Do not obtain trust solely from a checksum supplied inside an untrusted ZIP; verify the publisher/source through a separate trusted channel. Built-in pinned versions cannot be overridden by this file. Removing a local approval blocks subsequent operations; it cannot interrupt code already executing. This is an explicit maintainer workflow, not automatic signing or publisher authentication. The accepted runtime runs with the WSET main process's local permissions; it is not a sandbox. Never approve arbitrary/unreviewed code. Future automatic publisher-signature verification and support for different provider contracts are separate work.

## API and compatibility
The runtime exports `createTranslationModule({manifest, profile, settingsFile})` and returns the matching `version` plus methods `settings`, `configure`, `status`, `warm`, `install`, `downloadStatus`, `cancelInstall`, `translate`, `translateContent`, `close`. The host retains the stable configuration dialog, safe IPC, project mutations, and the Ollama installer link. The runtime owns model settings, actual translation, cache, managed Ollama lifecycle, progress and metrics. The first v2 release supports only TranslateGemma via local Ollama, just as before; no other engine is advertised. A new provider contract or a breaking API change still requires Core work.

Existing v1.0.0 remains explicitly selectable with its legacy host-bundled runtime; no automatic fallback from an external release is allowed. Install/select 1.0.1 to use external code. Legacy preferences in `Settings/wset-translation.json` and installed Ollama models are retained. Program modules, preferences and model files remain outside all website export archives.
