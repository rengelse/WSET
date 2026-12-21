# WSET v1.0.5 – Chromium Locale Optimization

- Retain only Chromium UI resources en-US, nb and es on Windows using Electron Builder's electronLanguages setting.
- Resolve Norwegian and Spanish locale variants to installed resources; use English for other locales, before ready.
- Prune additional regional locale packs from the staged Chromium directory only, then verify all three locale packs exist, are regular nonempty files, and no extra locale packs remain before NSIS build.
- Include Chromium locale count/files and bytes in wset-footprint.json.
- Extend disposable Windows VM smoke test to exercise supported and unsupported --lang values.

WSET language resources, website translations, templates, modules, projects, image processing, installer paths and update behavior remain unchanged. No differential updates in this release.

Based on the v1.0.4 footprint report: 55 packs = 51,195,034 bytes; retained 3 = 1,947,038 bytes; expected reduction 49,247,996 bytes (uncompressed). Installer compression savings require a real Windows build.

Node tests verify configuration, selection and package inventory with fixtures. Actual Windows package and Electron locale startup must be verified separately; run npm run dist and inspect dist/wset-footprint.json. On a disposable clean Windows VM, run scripts/smoke-install.ps1 -Version 1.0.5 -DisposableVM using PowerShell 7.
