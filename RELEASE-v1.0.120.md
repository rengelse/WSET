# WSET v1.0.120 – Renderer Runtime Diagnostics & Bridge Hotfix

Baseline: v1.0.119 – Universal Module Localization & Translation Workspace.

## Scope

User reported failed Preview and `cbpm:export` with the generic isolated renderer failure. Both paths share `template-renderer-sandbox.mjs`. The previous error handler disposed of the guest error without reporting its cause. This candidate reports bounded guest error details and method/page/locale, differentiates runtime unavailable, timeout, bridge limit, memory, stack, guest errors and invalid input/output, and exposes renderer errors in project Preview and gallery HTTP responses. The narrow pure host bridge now returns data-only error envelopes so expected failures (e.g. invalid URL) can be caught by guest code without throwing host errors across WASM. It does not increase limits, grant permissions or allow unsandboxed fallback. No template or module changes.

## Verification

- Full local `npm test`: 595 passed, 0 failed, 174 skipped (769 total).
- Focused renderer suite with four actual template roots and ZIP files: 13 passed, 0 failed, 1 skipped (14 total). Includes 228 raw route parity checks using the trusted fixture harness, import and unknown template update, data-only bridge error handling and actual HTTP error visibility in project Preview and gallery when WASM is missing.
- Real QuickJS engine, original Windows/Electron failure, packaging/build and actual production export remain unverified. npm registry access failed with EAI_AGAIN. The exact cause of the reported runtime failure remains unknown; the bridge change is a possible contributing fix, not a confirmed resolution. Do not treat this as production acceptance.

## User verification

Run this candidate in a test installation with the same existing project (back up before changing versions). Open Preview or generate the site. If it fails, capture the full new WSET_RENDER_* error. No template re-import, changes to project data, additional manual configuration or disabling sandbox is required. If using the previous production installation, avoid publishing via a mismatched renderer.
