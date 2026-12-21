# WSET v1.0.154 – Area Subpage Navigation & Editing

Baseline: approved WSET v1.0.153 Website Management & Backup Simplification.

## Changes
- In the website editor, a parent page with explicit editorParentId children now has an obvious group heading (clickable across the full heading), an independently selectable Overview page and a named Subpages list. Counts come from the existing hierarchy. Expanding the selected parent's group collapses its own overview sections so that its child pages are immediately accessible. Clicking Overview again opens its existing sections. Selecting a child opens its actual page ID and preview route, with all its own sections.
- Uses existing generic pageTreeModel; no hardcoded area IDs, no inferred parent links, no template-specific editor logic. Search, legal groups, rental hierarchy, independent page and section switches, and existing editor commands are retained. New chrome labels use existing NO/EN/ES UI localization independently of the website locale.
- No changes to MAL-12 v1.0.60, project content schema, renderer, public design, core backend, publication, registry, backups, tasks, analytics or modules. No new runtime dependencies.

## Verification
- 47/47 targeted Node tests passed, no failures/skips. Actual MAL-12 v1.0.60 supplied via WSET_MAL12_ROOT (unpacked) and WSET_MAL12_ARCHIVE (original ZIP). All 15 detail pages rendered in three languages (45 renders); active section annotations and dynamic property slots verified. Real editor commands change detail title, body, image, gallery caption, visibility and SEO metadata; overview and sibling page render output remains unchanged. Existing hierarchy import and save/reopen, backup, registry, tasks, analytics recovery and packaging tests passed. See qa-logs/v1.0.154-regression.tap.
- Three Chromium test runs passed: new area navigation with actual template data, previous hierarchy test and v1.0.153 dashboard menu. UI tests simulate Electron IPC and preview routing; no full Electron/Windows or actual live iframe navigation was performed. See qa-logs/v1.0.154-*-browser.txt.
- The native template renderer was tested directly, not through the isolated production renderer/complete publication path. SEO is checked in returned renderer metadata. Existing template section visibility defaults are retained (hidden sections remain hidden unless explicitly enabled).
- Exact user project folder and actual Windows build remain untested. For verification, open Rediger nettsted > Områder > Undersider > Altea; select Bo i Altea or Galleri. Open Oversikt to edit area cards independently. No template upgrade needed.

## Repeat tests
Set WSET_MAL12_ROOT to unpacked original MAL-12 v1.0.60 and WSET_MAL12_ARCHIVE to its ZIP. Run `npm run test:area-navigation` and `node --test tests/page-hierarchy-v1.0.113.test.mjs tests/project-registry-task-persistence-v1.0.151.test.mjs tests/project-registry-consistency-v1.0.152.test.mjs tests/website-management-v1.0.153.test.mjs tests/analytics-access-recovery-v1.0.150.test.mjs tests/app-packaging-rc56.test.mjs`. Set WSET_HIERARCHY_SITE to the unpacked project/website.json and run `python tests/area-subpage-navigation-v1.0.154-browser.py` with Chromium/Playwright installed in the QA environment. These are development test prerequisites only; not end-user dependencies.
