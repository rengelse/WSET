# WSET v1.0.62 — Project Overview & Task Management

Based on v1.0.61. The approved overview and create/edit task modal designs are implemented using the existing WSET renderer, controls and local workspace preferences. Universal Module Adapter Decoupling is deferred to v1.0.63.

## Overview
- Compact project header, existing project cover API (local raster or neutral placeholder), primary navigation actions, clickable KPI cards, progress checklist with settings shortcuts, dynamic module library status and follow-up panel.
- Last publication uses existing workspace publication history; it does not equate local export with publication or claim live website verification. Green status only for confirmed completed website transfer with no newer failed website attempt indicated by the latest history entry.
- Task panel remains accessible if the project health API fails. Responsive layout and task-table scrolling are scoped to this page.

## Tasks
- Same `wset-tasks-v1:<project UUID>` storage key and existing workspace Settings preference service. Legacy `{text,done}` items are normalized without inventing historical timestamps. Existing items are written in the extended format only when changed.
- Add and edit using the same modal: title, description, priority, status, due date, category, local assignee label, reminder, important and visibility flags, editable subtasks, created/updated time. The quick-add field pre-fills the title. Confirmed delete, cancel, completion toggle and project-isolated filters.
- Hidden tasks remain accessible in Skjulte. I dag includes overdue open tasks. Important includes high-priority or starred open tasks. Progress counts all project tasks including hidden tasks. No collaboration, background notification service, new database or server code. Reminders appear in the overview while WSET is open; they require a due date and are not OS notifications while the application is closed.
- Existing preference storage limits are unchanged; errors are reported without silently overwriting corrupt JSON. Tasks remain local workspace settings, not website/export content.

## QA
- 49 passing Node tests, zero failures, 10 skipped, across task model, project dashboard, publication lifecycle, packaging and selected module regressions. See `qa-logs/v1.0.62-regression.txt`.
- Actual renderer Chromium test with simulated Electron IPC: confirmed publication status, legacy tasks, add/edit/cancel/delete, status/visibility filters, subtasks, reminder data, project isolation and three viewport widths. See `qa-logs/v1.0.62-browser.txt`.
- Source package inventory verified. No full Windows installer, packaged Electron execution or production publication tested. No changes to templates, modules or backend publication code.
