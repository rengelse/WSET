# WSET v1.0.179 – SMTP Package Inventory Hotfix

Fixes the build preflight failure in v1.0.178: `designer/core/contact-deployment.mjs` was omitted from `build/app-files.json`. The explicit allowlist now includes this module exactly once, in sorted order. Source and packaged inventory checks remain unchanged. No SMTP runtime or other functional code changes. Version metadata and status bar updated to 1.0.179. New packaging regression test verifies explicit inclusion, rejection of omitted/unapproved files, and module import from an isolated allowlist staging directory.

Validation: original error reproduced; electron-builder config import passes. Targeted packaging and contact tests pass. Broader standalone run: 28 passed, 1 failed due to missing original MAL-12 v1.0.56 test fixture, 1 skipped (external template ZIP). Windows NSIS build and live SMTP not run here.
