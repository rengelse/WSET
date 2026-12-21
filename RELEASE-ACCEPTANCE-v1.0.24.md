# WSET v1.0.24 – outstanding release acceptance gates

Scope: WSET Core; existing templates and Smart Assistant are independent fixtures, not modified products. Do not treat local Node tests as Windows or hosting acceptance. Do not remove the XML or universal assistant publication guards until the respective server contracts are proven.

## Windows build and dependency security

On a trusted Windows x64 build machine, using Node satisfying `package.json` engines:

```powershell
npm install
npm audit --omit=dev
npm audit
npm test
npm run dist
npm run verify:release
```

Review advisories and save the reviewed lockfile. Rebuild from that reviewed lockfile with `npm ci` to check reproducibility; do not blindly apply `npm audit fix --force`. The build must produce `dist/wset-footprint.json`, the installer, blockmap, and `latest.yml`. Measure unpacked/installer bytes and compare with the previous actual build. Check the Authenticode signature and trusted publisher separately (hash validation is not code signing); if signed release is required, reject unsigned/untrusted output. Do not publish fixture installers. The blockmap check verifies presence and file type, not its internal contents; differential download remains disabled. Release remains manual.

## Windows runtime acceptance

- Clean install with an empty workspace, import all ten current template ZIPs and Smart Assistant separately; check project isolation and no bundled projects/modules/templates.
- Open, edit, save, undo/redo, close/reopen, backup and restore each template; test actual Sharp crops, video playback/seek, dynamic property API, maps, responsive preview, scroll position, language and hidden content. Verify actual output after every edit, not only generated HTML.
- Verify read-only catalogue refresh on visibility/return, change a ZIP externally and check refresh, conflict rejection and stale selections. Profile cold and warm app startup, edit-to-preview latency, memory and CPU, repeated library/media access and large real catalogues; use representative Windows hardware. Record raw measurements and hardware/version.
- Test actual signed/unsigned release policy, cancellation, dirty save/discard, interrupted downloads, cached/tampered downloads, failed installation, workspace resume, reinstall and uninstall. Use an isolated test release or local controlled update fixture. Do not overwrite customer workspace.
- Test process crash and recovery of saves, backups and publication journals. Physical power-loss behavior is not proven by simulation.

## Hosting / server gates

- Build actual Astro sites using reviewed dependencies; test PHP 8.3+, XMLReader/DOM, MySQL/MariaDB, cron, mail and external services on disposable hosting. Test FTP/SFTP/FTPS, failed upload, disconnect, rollback and stale/foreign file preservation. Put the site in maintenance mode and pause cron during activation.
- Resolve empty-snapshot and unknown-offer-type PHP server contracts before lifting publication guard; use confirmed supplier snapshots, test no stale listings and fail-closed behavior on malformed or unexpectedly truncated feeds.
- Verify live REDsp imports, real Ollama/TranslateGemma translations and Smart Assistant v2.0.0 production dialogue for all ten templates. Keep universal production mode blocked until confirmed.

## Test evidence

Retain per-test skip reasons; absent historic module/project/hosting archives and native dependencies are not passing tests. The optional historical test assets are distinct from the current eleven supplied fixture ZIPs. Re-run the complete suite on the final bytes; retain log, build inventory and footprint, dependency audit and platform results. No P0/P1 finding may be marked fully accepted on code review alone.
