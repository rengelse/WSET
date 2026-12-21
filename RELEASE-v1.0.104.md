# WSET v1.0.104 – Furniture Cleanup & Final Acceptance

- Removed the property-linking editor section, navigation step, completion indicator, package summary field, register detail fields/help, and property-reference searching. Removed the corresponding renderer write handler and unused scoped CSS.
- Pictures now navigates directly to Visibility and back. All ten remaining sections and target-audience fields remain.
- Fixed redundant search rerender during blur (detected during register search regression testing).
- Existing catalog fields and imported references are not modified or erased: this is an application UI release, not a model, import/export, website-template or publication-engine change. Existing website-side linking behavior is not removed by this release.
- Register layout and other functions remain unchanged. Updated the earlier renderer regression test and CSS parity assertion to reflect the intentional removal.
- Verification: Node suite and four furniture Chromium regression scripts (simulated IPC/translation/media, real renderer/catalog core). Windows/Electron and live services are not tested here.
