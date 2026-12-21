# Legacy module migration: signed Translation Engine v2

Existing program manifest and runtime ABI stay unchanged. Optional `signature.json` uses the exact Ed25519 file inventory from UNIVERSAL-MODULE-CONTRACT-v1.md. Only a new v2 release may use this extension. The built-in 1.0.1 digest cannot be overridden. The signed archive contains module.json, translation.json, runtime.mjs, signature.json under modules/translation-engine/. The signing CLI works unchanged for this type.

A signed runtime requires both a trusted publisher for translation-engine and explicit per-content approval on selection. Publisher approval alone is not runtime approval. The approval is kept in `.local-runtime-approvals/` under the library and is not an interchangeable PHP approval. Removing trust or approval prevents later execution. Signed modules are not executed at import. Legacy unsigned v2 digest approvals and v1 profiles are unchanged. Local native JS is privileged code, not a sandbox; approve only reviewed code and independently verify the publisher fingerprint.

The extracted module source is at `module-sdk/translation-engine`. For the maintainer, create a key once in a secure location outside the source and ZIP (or use an existing approved Ed25519 key). Example PowerShell commands from the WSET source root:

```
node scripts/sign-module.mjs keygen C:\secure\wset-module-publisher.pem
node scripts/sign-module.mjs sign module-sdk/translation-engine C:\secure\wset-module-publisher.pem C:\release\Translation-Engine-v1.1.0-MODULE.zip
```

Keep the private key private and backed up; never include it in the distributed module or WSET. Distribute and verify the publisher fingerprint through a separate trusted channel. The destination directory must exist. Import the signed ZIP through Moduler, approve the publisher and select the module version with explicit local runtime approval. Existing settings are reused. Prior versions remain selectable. Do not sign test keys as production releases. Candidate 1.1.0 is a source kit, not a signed production module.

See RELEASE-v1.0.59.md for remaining adapters and acceptance gaps. Do not declare final acceptance until all legacy modules have migrated and real installed application tests pass.
