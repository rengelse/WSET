# WSET v1.0.110 – Universal Module Pricing & Preview Capabilities

Base: 1.0.109. Additive universal SDK v2 extension. The legacy core currency implementation is deliberately retained until the separate module and templates are accepted.

- Signed module settings: validated `select` and `multi-select`, generic renderer controls and typed IPC payloads.
- Signed module website capability declarations: `website.preview`, `website.dynamic-pages`.
- Version-bound additional approval for preview code; exact public JS/CSS and settings paths, read-only HTTP, no local PHP execution. Invalid/non-approved modules omitted. Existing browser bridge is trusted; preview approval is not a sandbox.
- Public PHP literal-head and HTML-shell injection using the existing publication assembly; manifest hashes maintained. Existing furniture PHP inherits the assembled assets.
- Neutral price markup for built-in property preview and furniture package/product rendering, including newly generated private catalogue fragments. No conversion or original-price data changes.
- No change to FTP/SFTP transports, project data schema, legacy core currency engine, existing module SDK packages or external templates.
- New source files registered in the exact build inventory.

## Verification

Node: 732 tests, 573 pass, 0 fail, 159 skipped (including missing external template/module fixtures and native dependencies). Seven new tests passed, including real loopback HTTP, signed module selection/grants/revocation, PHP CLI lint and execution of synthetic PHP page, manifest hashes, neutral prices and newly rendered furniture fragments. Actual generic module UI in Chromium passed with simulated Electron IPC. Node 22.16.0 used, below declared minimum 22.23.4; Windows/Electron release not built or tested.

## Pending

Currency & Pricing v1.0.0 package, actual rate retrieval and safe preview data path, full MAL-01–11 integration (including their PHP and dynamic JS price markup), actual website generation and publication against external templates, and final removal of legacy currency code. PHP heads emitted purely through PHP strings or unsupported constructs are not automatically patched. See `UNIVERSAL-WEBSITE-CAPABILITIES-v1.0.110.md`.
