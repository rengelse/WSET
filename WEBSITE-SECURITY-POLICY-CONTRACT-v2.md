# Website Security — server-policy ABI v2 (WSET 1.0.175)

This is an optional data-only extension to the existing signed hybrid module contract. The module ID, manifest schema/adapter, local runtime contract and publisher/backend approval remain unchanged. Older signed 1.7.0 deployments retain the exact independently pinned Apache 2.4 baseline. The new ABI is not a general-purpose Apache configuration language.

## Module package and approval

Place `server-policy.json` inside `modules/website-security-production-protection/` in the **signed module inventory**. The existing Ed25519 signature covers the file. WSET requires the existing publisher approval and per-content local-runtime approval before it reads the descriptor from the validated runtime snapshot. No arbitrary Python code is invoked to produce this descriptor. The descriptor is limited to 16 KiB, parsed and validated by WSET. A local content-bound receipt is written in `Modules/.security-policy-approvals/` only after the approved signed release is resolved. This directory is private local application state, not website content. Preserve it and the existing publisher approvals with the module library. The server cannot supply this local approval.

Illustrative descriptor (not installed or shipped as a production module):

```json
{
  "schema": "wset-security-server-policy-v2",
  "policyVersion": 2,
  "platform": "apache-2.4",
  "headers": {
    "Content-Security-Policy-Report-Only": "default-src 'self'; img-src 'self' https: data:; object-src 'none'",
    "Strict-Transport-Security": "max-age=300",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)"
  }
}
```

## Validation and limits

- `policyVersion`: integer 2..1000000, monotonically increasing for a changed installed descriptor. An identical approved version may be repaired. Downgrade or same-version content replacement is denied unless the existing policy is explicitly rolled back first.
- `platform`: only `apache-2.4` is supported. New releases within this ABI need no Core changes; a new server platform or new kind of directive still requires a reviewed host adapter.
- `headers`: nonempty map of supported exact header names only: `Content-Security-Policy`, `Content-Security-Policy-Report-Only`, `Strict-Transport-Security`, `Permissions-Policy`. No arbitrary `Header`, `RewriteRule`, filesystem path, remote commands or raw configuration directives.
- CSP: one `default-src`; supported source directives are declared in `security-server-provision.mjs`. Use semicolon-separated directives without a trailing semicolon, ASCII spaces, permitted keywords, static hashes, `https:`, `data:`, `blob:`, `wss:` or explicit HTTPS/WSS host sources (including supported subdomain wildcard syntax). No external report destination or Apache expansion syntax. A strict CSP can still break site behavior; policy authors must test the actual site and start in report-only mode. Presence or equality is not proof of an effective CSP. Report-only without a configured report sink supports browser console validation, not centralized violation collection.
- HSTS: max-age 0..63072000, optional `includeSubDomains`; no preload flag. Establish HTTPS compatibility and obtain explicit installation approval. Browser HSTS caches may survive server-side rollback until expiry or max-age=0 is received.
- Permissions-Policy: unique feature names, `=()` or `=(self)`, comma-space separated. Feature suitability is the module author's responsibility.
- The immutable baseline still provides directory/file denial, no indexing and its existing headers. Extended headers are compiled by the Core using a narrow controlled representation. No arbitrary policy text is installed.
- Server software/banner hiding is provider-level and not part of this extension.

## Installation, persistence, rollback and verification

Installation is explicit in Website Security settings; updating the application or publishing the website does not activate a new descriptor. Installation uses the original SFTP transaction and rollback workflow. A private policy register stores schema 2, normalized descriptor, previous original rules and expected applied SHA-256. Schema 1 remains supported and is not automatically migrated. WSET checks both the local approval receipt and the exact reconstructed remote rules. It refuses unknown or externally changed policy. Ordinary publication retains the installed policy, not the currently selected module's proposed policy. If the local receipt has been lost, restore the module library or resolve the identical approved signed policy again before working with it; WSET does not silently trust remote metadata. The original rules are restored on explicit rollback; server configuration rollback cannot undo browser HSTS state.

Activation verifies an exact public disposable control file, denied disposable backup file, baseline headers, all declared header values and root HTTP status before commit. Failed activation uses existing transactional rollback. Post-publication verification is separate and read-only: it checks the installed policy and approval, origin and one default-language HTML response with the expected header values. It does not repeat access-control probes, prove the entire website secure, or certify API access, private directories, TLS cipher suites, CSP behavior or external services. Upload success remains distinct from security verification; a failed read-only post-publication check is stored as `not-verified` and surfaced as a warning, without rolling back committed website/data. No managed policy is `not-installed`. Existing module live inspection remains separate.
