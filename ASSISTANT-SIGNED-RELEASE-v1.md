# Signed Smart Assistant release ABI

The existing `wset-website-module-v1` manifest remains the publication interface. A signed new release adds `releaseAbi: "assistant-v2"` and uses a new three-part version (major >= 2; not an audited historical version). It retains the existing frontend/CSS paths, backend structure, universal export classes and two API entrypoints. This ABI denotes compatibility with the 2.0.0 renderer integration, not equality of code or a security guarantee. Both release signatures and explicit PHP release approval are mandatory. The legacy unsigned contract remains available to existing users under the existing constraints.

Use the existing SDK signing tool with a maintainer-owned key outside the source tree. Distribute the fingerprint through a separate trusted channel. Import via Modules, verify publisher fingerprint, then select the version and approve its exact PHP content. Test on a separate website before production. The legacy version can be selected again without editing WSET or project configuration.

AI Analytics uses the signed and approved release's hashes of `backend/runtime/entry-api.php` and `frontend/smart-assistant-live.js` during generation. The staged files must match these hashes; all existing patch anchors must still be present exactly once. Incompatible PHP/frontend revisions need a revised interface rather than weakened checks. The original 2.0.0 source hashes remain mandatory for the unsigned Analytics integration.

The SDK source candidate is not a signed production package. See RELEASE-v1.0.61.md for test scope and migration limitations.
