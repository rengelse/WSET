# WSET v1.0.339 – Global KPI Component & UI Standardization

Baseline: WSET v1.0.338. Client UI only.

## Approved design
Oversikt (Driftsmodus) is the visual reference. All migrated cards use the same markup generator, icon catalogue, grid and CSS palette. Card dimensions remain adaptive to content, number of cards and available width. White card background for all tones; selected filters retain a blue border, not a tinted background. Positive green, neutral blue, pending orange and attention red use the exact prior Overview colors. Existing filter labels, counts and routes remain. No added KPI cards to Importkø or Annonser.

## Implementation
- `designer/ui/workspace-kpi.js` owns KPI HTML and SVG catalogue, supports actionable and read-only cards and optional progress. Existing selectors `health-metric workspace-kpi`, route/filter data attributes, disabled state and publication status IDs retained. `style.css` owns all shared KPI styles and the palette, isolated from notification colors.
- Oversikt (both modes), Eiendommer, Utleieboliger, Møbelpakker and Diagnostikk now call the common renderer. Diagnostics still uses the existing snapshot, load values, memory/disk ratios and notes. Long values use common adaptive typography, not a diagnostic-only override. The original Overview icon paths and palette are preserved.
- Legacy KPI rules removed from project-workspace.css, overview-dashboard.css and server-workspace.css. The combined four touched CSS files are reduced by 1,794 bytes. Comprehensive CSS audit is not complete. No new stylesheet.
- Analytics/Statistikk retains its separate analytics presentation until that page is visually reviewed. Språk, editors, ULS and the other outstanding main pages remain out of scope.
- Manual browser fixtures that directly load scripts now load the shared dependency. New test verifies common renderer, color roles, escaping, filter/action attributes, progress and publication status IDs. Browser assertions compare computed colors and styles, not fixed width or height.

## Verification
36 targeted Node tests passed, no failures or skips. Eight Chromium scenarios passed: Overview (regular and limited access), extended property, own register, global import queue selection, content register, server diagnostics and full server shell. Actual computed palette checks for all five migrated surfaces. Test data/simulated IPC only; no live server or Windows Electron run, full regression or exhaustive rerun of older browser fixtures. Node environment v22.16.0 (below package engine requirement). Backend, preload/IPC, API, database, licensing, server runtime and deployment untouched. No server update necessary.
