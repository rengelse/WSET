# WSET v1.0.174 – Universal Data-Preserving Module Updates

Baseline: WSET v1.0.173 FULL-SOURCE. Actual module inputs: signed Website Analytics v1.5.5 and v1.5.6 archives supplied in the conversation. Their runtime inventories differ only in public/assets/analytics/collector.js.

## Fix

The previous provisioning maintenance implementation pinned target versions 1.5.2–1.5.5 and deliberately excluded collector.js from runtime replacement. New releases now use the exact runtime inventory of locally verified publisher-signed and individually backend-approved modules, including retired versions for identifying installed files. Historical fingerprints remain read-only compatibility evidence for existing 1.5.1–1.5.5 installations (including exact central-consent transforms). They are not an allowlist of new versions.

The update engine matches the entire module runtime against one verified release, distinguishes standalone and central consent, checks the central bridge, consent gate, receipt endpoint and central host adapters, and deterministically builds the selected collector's central variant where applicable. Only changed runtime files and existing ownership manifest entries are replaced. Existing config, storage identity, databases, report keys, site identity and unrelated website assets are not publication rows. The existing transactional staging, optimistic hash checks, HTTPS report identity/access verification and rollback are retained. A no-op update also rechecks file/config identity after verification. Explicit user approval remains required; stable semantic versions are compared numerically. Unknown runtime, incompatible consent, changed schema and unauthorized transitions fail closed. Existing historical transitions retain their previous reviewed migration path.

Keyword deletion no longer requires the installation version string to be 1.5.5. It uses a verified runtime with a compatible maintenance protocol, original site/read identity, SFTP SSH/PHP CLI and explicit confirmation; the phrase is passed via stdin. No existing keyword data is automatically cleaned.

## Forward-compatible update contract (Analytics hybrid adapter)

A new signed stable full-ABI Analytics release with identical backend inventory can update collector.js directly. No new WSET version or module manifest modification is required for that class of update. For new compatible PHP changes, optional `runtime-update.json` in the signed module root has exactly these fields (optional `keywordDelete`):

```json
{
  "schema": "wset-analytics-runtime-update-v1",
  "fromRuntime": ["<64 lowercase hex source runtime fingerprint>"],
  "dataPolicy": "preserve-no-migration",
  "reportProtocol": "3",
  "keywordDelete": "stdin-v1"
}
```

The fingerprint is SHA-256 over UTF-8 JSON of lexicographically sorted `[relativeRuntimePath,sha256OfBytes]` pairs for all module `website/` files, with the `website/` prefix removed; use exported `analyticsRuntimeFingerprint` in WSET for the canonical implementation. The declaration is included in the Ed25519 signature and the per-content backend approval. It binds explicitly to the verified source inventory and permits changes only to collector.js and existing core.php, store.php, maintenance.php and report.php. No new paths, schema, storage, bootstrap, collect endpoint or consent contract changes can be authorized by this declaration. `keywordDelete` is optional and attests compatibility with the existing exact-phrase stdin protocol and output format. The declaration is a publisher attestation, not proof that arbitrary PHP preserves data. Review and explicit approval of trusted code are still necessary. Database migrations and other runtime ABI changes require separate reviewed engineering. Scope is the Analytics hybrid adapter; no changes to unrelated module upgrade protocols.

## Verification

Linux, Node 22.16.0 (below application's declared production minimum). `qa-logs/v1.0.174/target.tap`: 80 tests; 50 pass, 0 fail, 30 skipped due to missing external fixtures/older module packages. Includes 16 new tests: actual 1.5.5 -> 1.5.6 standalone and central consent, real SQLite file containing a historical row (byte-for-byte preservation), ownership manifest, repeat/no writes, wrong identity, cancellation, runtime and consent tampering, failed HTTPS verification rollback, upload failure, concurrent config change, FTPS and rejecting plaintext FTP, SFTP deletion protocol, test-signed future 1.5.10 numeric downgrade rejection, explicit compatible PHP transition, rejection of unknown source/missing declaration/schema/consent changes, future maintenance declaration and historical source without a library receipt. Remote transport, HTTP responses and CLI are controlled test doubles; real SQLite file is used, not a live server. Future release fixtures are test-only, not shipping modules. `regression.tap`: 55 tests; 53 pass, 0 fail, 2 skipped. Covers prior dependency integrity, publication handler, safe publication, template activation/recovery/progress. Existing historical QA logs from v1.0.173 retained, including the four pre-existing broader regression failures; full suite not rerun. No live server, real SSH CLI, Windows/Electron build or production acceptance test performed.

## Install

Close WSET and update application source/build only. Retain all Projects, Templates, Modules, Backups, workspace and server files. Open the same project, keep Analytics v1.5.6 selected (with its existing publisher/backend approvals), click Oppdater Analytics and approve the runtime change. For an intact v1.5.5 deployment expect 1 changed runtime file, plus an existing ownership manifest entry if present. Do not disconnect/reconfigure Analytics, uninstall, delete databases or repeat template activation. After success, verify old statistics and a new search; reload site without stale cached JavaScript if needed. No new Analytics module archive is required. Real webhotel verification remains pending.
