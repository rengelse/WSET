# WSET v1.0.175 – Universal Security Policy & Publication Verification

Baseline: the user-provided WSET Editor v1.0.174 FULL-SOURCE archive. Actual compatibility fixture: the supplied signed Website Security v1.7.0 module. This release changes security infrastructure only. No new production policy or module release is included.

## Implemented

- Preserve the existing pinned Apache 2.4 baseline, signature checks, runtime approvals, SFTP transaction and rollback. No arbitrary policy directives from modules.
- New optional signed `server-policy.json` declaration with a versioned and bounded header ABI; see `WEBSITE-SECURITY-POLICY-CONTRACT-v2.md`. New compatible policies can be distributed in signed modules without changing Core. WSET builds the configuration from validated data. A local content-bound approval receipt prevents an altered remote policy register alone from authorizing new rules.
- Schema-1 installed server records are read unchanged. Schema-2 records preserve the installed normalized policy, original rules, and exact expected hash. Updating WSET or the selected module does not activate new rules. Explicit installation remains required. Upgrades and rollback use the existing transaction. Unknown policy, unapproved changes, mismatched target, downgrade or changed same-version policy fail closed.
- Installation checks all declared header values and the existing disposable control-file tests before committing. Ordinary website publication preserves the already installed rules.
- After a successful direct website publication, when Website Security is enabled, the host independently checks the installed managed policy and one default-language HTML response. The report distinguishes installed policy and headers from file-isolation verification. Missing policy or failed verification is visible in Website Security settings and a warning is shown after publication. No automatic rollback of committed website/data for a failed read-only verification; upload success is not security approval. The existing module live audit remains in place.

## Scope control

Only five existing implementation files were changed: `designer/core/security-publication.mjs`, `designer/core/security-server-provision.mjs`, `designer/core/server-manager.mjs` (security-only calls), `designer/main.cjs` (security-only wiring), `designer/ui/app.js` (security status text). Two existing version fields changed: `package.json` and `designer/ui/index.html`. No existing file removed. No other runtime file, dependency, template, rendering, preview, project data format, property/furniture/rental implementation, Analytics runtime maintenance, other module or packaging allowlist modified. The QA folder records byte-level SHA-256 comparisons.

## Verification limitations

Linux / Node 22.16.0 (production requirement in package.json is >=22.23.4). Full original and updated test suites were run using the same available external fixtures. See comparison in `qa-logs/v1.0.175/verification-summary.json`. Existing missing native template fixtures, missing dependencies and older failing tests prevent a clean full acceptance. New policy tests use test-generated Ed25519 signatures, simulated SFTP transport and local HTTP; the additional local Apache test uses actual Apache static HTTP responses and rollback. No live customer server, full MAL-12 website/PHP integration, Windows/Electron installation or real SFTP/HTTPS acceptance was performed. The test-only descriptor is not a production policy and is not shipped as an installable module. The release is a candidate for user-side testing, not production-security certification.

## Installation

Follow `PATCH-INSTRUKSJON-v1.0.175.txt`. Keep v1.0.174 and the existing workspace as rollback foundations. Website Security v1.7.0 stays selected and its active rules remain unchanged. No new CSP/HSTS/Permissions-Policy values are applied by v1.0.175 itself. The next signed Website Security module must supply and test the actual compatible policy. Only Apache 2.4 is supported by this ABI; new server platforms require separately reviewed adapters.
