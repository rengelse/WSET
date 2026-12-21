# WSET v1.0.177 – UI Consistency & Interaction Stability

Base: v1.0.176 Traffic KPI & Visitor Reporting. This release is limited to the WSET renderer UI, navigation and project picker. No changes to the analytics calculations/runtime, website templates, security policy, publication, project storage, data model or module provisioning engine.

## Changes

- Overview and the website-library tabs share the same desktop/mobile-width padding, background, heading size, heading margins and navigation layout. The existing other-tab appearance is the reference. A stable scrollbar gutter prevents content-width changes while data loads.
- The installed-module catalogue is no longer a blocking prerequisite for displaying the overview or switching to other library tabs. Navigation reconciles existing buttons rather than rebuilding them during a catalogue refresh. The last confirmed installed-module tab list is retained while awaiting results and when refresh fails. The first start without a confirmed catalogue initially shows only the base tabs. A successful new catalogue can add or remove the Statistics tab. The catalogue cache is short-lived (10 seconds), scoped to the current project for report cards, and module management provides fresh catalogue results after its own refresh. In-flight requests are coalesced and superseded responses cannot overwrite tab availability.
- The project library mounts its stable structure before showing the native dialog, with a viewport-bounded height (min(780px, 88vh)) and a scrollable inner content area. Opening is guarded against duplicate calls; a catalogue change refreshes the mounted list instead of remounting the whole dialog. Loading metrics show a dash until data arrives.
- Project count updates retain the existing button, reserve its width and coalesce concurrent requests. Empty overview renders synchronously, independent of module-catalogue and project-count response time. Long project names can truncate visually to protect button placement; their full text is accessible in the title attribute. Scroll anchoring is disabled for the two library workspaces to avoid automatic repositioning while content below the header changes.
- The native close button receives initial focus; focus returns to the opening control on close when it remains visible, without forcing a scroll. Existing cancellation, project selection, deletion, modal operations and database behaviour are preserved.

## Verification

Real headless Chromium with controlled mock Electron IPC: `tests/ui-interaction-stability-v1.0.177-browser.py` passes delayed catalogue/count/list responses, a physical pointer down/up while background requests complete, a single project-modal open, stable dialog bounds, focus restore, header geometry parity, tab identity across navigation, temporary catalogue errors, actual catalogue membership changes and responsive layout at 1600×1000 and 1040×660. Existing `unified-project-dashboard-v1-browser.py` passes with and without prior recent-project history, including project changes, cancellation, deletion and Escape. Browser tests do not establish behaviour of the native Windows Electron window under real filesystem/IPC load.

Targeted Node regression: 52 passed, 1 failed, 8 skipped (61 total). Actual Analytics 1.5.5 and 1.5.6 archives supplied. The sole failure, `template-gallery-rc49.test.mjs`, cannot import the obsolete `legacyTemplateDescriptor`; reproduced in the unmodified v1.0.176 baseline. Skips reflect missing security module/template test fixtures. Node environment v22.16.0 (below the package's declared engine minimum 22.23.4); full Windows packaging/build has not been run. See `qa-logs/v1.0.177/` for logs.

## Installation

Update the WSET application from this full-source archive using the existing build/install workflow. No change to installed modules, website templates or project data. No regeneration or publication required. Test cold startup and the four library tabs, opening/closing Mine nettsteder, selecting a project and rapid navigation, with existing data.

The additional isolated Traffic KPI browser test did not return a result before its timeout and is not counted as a pass. The Analytics UI and reporting source files are unchanged.
