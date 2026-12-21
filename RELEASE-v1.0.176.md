# WSET v1.0.176 – Traffic KPI & Visitor Reporting

Base: supplied v1.0.175 Universal Security Policy & Publication Verification. No rollback to the alternative v1.0.174 reporting build.

## Changes
- Traffic displays six compact cards: unique, new and returning visitors, visits (sessions), page views and pages per visit. Six columns on wide screens; existing responsive breakpoints remain.
- Active duration and bounce rate move to Extended statistics alongside returning visitor share and identified visits per unique visitor. Bounce rate remains unmeasured.
- Authenticated traffic reports negotiate `X-WSET-Analytics-Visitors: 1`, including rolling reports. The closed report validator accepts the complete v1.5.7 visitor group and rejects inconsistent totals/coverage. Older reports remain accepted. No raw IDs are exposed.
- Historical unidentifiable sessions remain included in visit totals. Missing visitor metrics render as unavailable, not zero; partial coverage is labeled and period deltas require full coverage and valid adjacent snapshots. A visitor can be both new and returning in a period.
- Norwegian, English and Spanish UI strings included.
- No modification of Analytics module, database schema, server provisioning, security policy, publication or templates. Existing signed module update contracts preserved.

## Verification
Node v22.16.0 (below package engine recommendation). Targeted Node suite: 55 tests, 47 pass, 1 fail, 7 skip. All 6 new report/negotiation tests passed; 4 actual signed v1.5.7 transition cases passed. The one failure in historical report request-count regression (14 vs 10) was reproduced unchanged on v1.0.175. Security policy integration tests requiring a signed security ZIP were skipped; the descriptor test passed. Chromium browser acceptance was attempted but timed out; headless Chromium diagnostics indicate graphics initialization failure. Browser test included for local rerun. Windows/Electron and live website acceptance remain outstanding. Test data is controlled; not real user statistics.

## Install
Update WSET from 1.0.175 to 1.0.176, keep Analytics v1.5.7 installed and deployed, then open Analyse → Trafikk and refresh. No republishing is needed for the WSET reporting-only change if v1.5.7 runtime is already deployed. Older versions continue to show historical session data, but visitor cards need compatible collected data.
