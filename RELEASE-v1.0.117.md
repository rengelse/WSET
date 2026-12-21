# WSET v1.0.117 – Universal Template Decoupling

Baseline: WSET v1.0.116 Universal Document Settings & Review. Development candidate, not production approved.

- Removed bundled renderer registry and MAL-12-specific renderer copy. Dynamically discovers and binds validated source graphs, including compatible unknown template IDs and updates.
- Introduced isolated-js ABI v2 and pinned QuickJS dependency. Production fails closed without the real engine; no unsandboxed renderer fallback for native graphs.
- Uses graph for preview and checks corresponding publication header/footer; retains existing editor and catalogue projection, legacy compatibility path and independent project locale handling.
- No changes to the four template ZIPs. Document settings/review code retained from v1.0.116.
- Verified using the trusted fixture harness: 228/228 raw HTML routes and 228/228 structured static export shell checks across the four templates; eight sample HTTP preview/gallery requests and eight private source denials. Actual imports of four template archives and two versions of unknown ID (without furniture page). Targeted suite 10 passed, zero failed, one skipped (real runtime security).
- Mandatory real runtime acceptance BLOCKED: dependency unavailable in environment, Node below supported minimum. Full Astro, live server, Windows Electron and actual runtime security not verified. Existing explicitly trusted Astro build is outside renderer isolation.

See UNIVERSAL-TEMPLATE-DECOUPLING-v2.md for contract, limits and acceptance gate. See qa-logs for actual executed test output.

Full regression: 594 passed, 0 failed, 162 skipped (756 total). Application source inventory verified.
