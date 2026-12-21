# WSET Editor v1.0.364 – Property Workspace Restoration & Preview Integrity

## Baseline
- WSET v1.0.363 APP-WP04, komplette kildepakken, SHA-256
  8df393b7f8a3be19a40ec5eb0d428e9442fbefa998642297487d6c25a2211ac4.
- Uendret MAL-12 v1.0.106, SHA-256
  915ea022b6fb5050be7e44b8619fd6f367ee52e3d57c91095c50e106e2f62030.

## 1. Published properties – restoration, not redesign
- The default and project-change reset use the existing Property Service
  workspace-register flat projection: scope=all, development_view=members.
  In the existing PHP contract, the members-only predicate applies exclusively
  when scope=New. With scope=all this returns ALL individual registered properties,
  including standalone, project-linked, and resale properties. It does not
  modify or remove project membership.
- The All tile reselects the flat projection. The Existing tile is also flat.
- The existing Projects, Entries in projects and Standalone filters remain
  available. Only an explicitly selected Projects view can display project
  rows and project-management actions; the ordinary property list and grid
  select a property and use the existing revision-checked detail/editor path.
- The full-register selection predicate follows the new default. Pagination,
  filters, selected property, physical/matching selection, deletion confirmation,
  existing broker assignment and the original editor/save pipeline remain in place.
- No database migration, write, deletion, reimport or regrouping is required.

## 2. Designer preview only
- The existing /__designer-preview/{locale}/properties/ route requests at most
  three real, visible, eligible property cards from the server. It uses the
  existing paginated, revision-pinned lightweight workspace-register read to
  choose individual properties or a representative from each project, then the
  existing property detail endpoint. Hidden/restricted/rental entries are excluded
  using the same native public projection as before; a group's next eligible
  member is tried if necessary. Zero to two available results are displayed
  without placeholders. Cards use their actual cover image and existing locale
  and broker data; complete gallery data is not sent with a listing card.
- Designer property hyperlinks stay on the designer route. Individual detail is
  loaded by its exact public ID and enabled category, without downloading the entire
  catalogue. That read retains all individual photos, floor plans, descriptions,
  highlights, prices, and broker identifiers. No fallback to demo/XML data.
- A stale revision, switched project, invalid response or read failure does not
  result in a partial or fabricated sample. Existing authorization and renderer
  security limits remain unchanged.
- The regular loopback website preview routes, explicit grouped project detail,
  homepage catalogue API, full registry reads, publication, and MAL-12 are not
  subject to the three-card design limit. The full ordinary loopback preview
  can still encounter its original renderer limit on a very large payload;
  this release deliberately only bounds the Designer property route.
- No new UI styles, translation engine, registry, runtime package, PHP/API/schema,
  publishing or template-export logic were added or modified.

## Verification
- All seven new tests pass. The actual property-manager event path is tested
  with the existing API contract as a fixture: default flat list, property
  selection, direct opening of current editor, explicit project view, switching
  back to All, reset, and no write calls. Preview tests cover all/new/used,
  actual identity, hidden/restricted/rental, project members, invalid/revision
  failures, direct complete detail and navigation.
- Actual MAL-12 v1.0.106 renderer graph through the test-only trusted executor:
  431 generated fixture properties with 10 language descriptions and 40 media
  each. Ordinary full input 16,814,045 characters exceeds the existing 12,582,912
  character limit; designer category inputs 972,310–972,542 characters and
  individual details 914,387–914,455 characters. Each category displays exactly
  three cards when enough eligible properties exist. The server route and graph
  are real; the test data and sandbox executor are fixtures, not production data.
- Entire active test suite: 322 files / 2,058 test events. v1.0.363 baseline
  1,673 passes, 75 failures, 303 skips; v1.0.364 1,680 passes, 75 failures,
  303 skips. Multiset comparison of file/test/outcome/skip confirms every previous
  outcome is unchanged and the seven additions pass. The 75 existing failures
  are not counted as passes or automatically excluded.
- Packaging with current MAL root AND ZIP fixture: 32 pass / 0 fail / 0 skip.
  Source package inventory verified; JS syntax checked on all changed scripts.
- Actual QuickJS WebAssembly runtime unavailable in this environment; separate
  verify:renderer blocked. No live server, PHP, real Electron/Chromium window,
  Windows NSIS build or publication was performed. The user should confirm
  opening actual properties and the Designer pages against the live register.
