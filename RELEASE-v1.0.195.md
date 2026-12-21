# WSET v1.0.195 – Universal Module Deployment Progress & Feedback

Basis: v1.0.194. No module ZIP or template changes. The existing publication, target, ownership, approval, data-preservation and transaction policies remain unchanged. An optional read-only preflight abort signal and observational callbacks have been added.

## User workflow
From Settings → the applicable module, start Verify server installation or Install / repair module. The common dialog shows the current real operation, elapsed time, file/entry counts when the total is known, uploaded payload bytes, a collapsible phase log and final state. The bar measures the **current phase**, not the whole operation. Unknown totals use an indeterminate bar. Rechecks may start a new count, and candidate backups can be rejected before trying the next one. No timer-based percentage is used.

Universal module deployment and Smart Assistant report manifest/backup recovery, runtime and integration checks, preparation, approval, staged upload, recheck, activation, final verification, rollback and cleanup. A read-only check can be cancelled between safe file operations (not by interrupting an active SFTP call). After preflight, cancel in the existing confirmation dialog. Once activation has been approved the new dialog does not interrupt the transaction. The dedicated Analytics installation/maintenance/access recovery, Website Security installation/rollback, HTTPS verifications and private provisioning use the same dialog with their available real checkpoints. Provider execution and HTTPS calls have no fabricated percentages. All new UI labels have Norwegian, English and Spanish translations independent of website locales. No sensitive file contents or paths are included in the progress event stream.

## Testing
- 43/43 focused module deployment/progress tests (including signed SEO package), with actual byte totals, rollback, cancellation and observer exception coverage.
- Chromium progress test passed with mocked IPC: real Settings deployment section, counts, unknown totals, request isolation, cancellation, pending/success/error outcomes, rollback log, EN/ES, cleanup. Existing full Settings navigation test also passed.
- Offline integration: actual MAL-12 v1.0.64, SEO v1.1.0, Analytics v1.5.7, Security v1.8.0 export/recovery; 312 server files checked, only private ownership manifest transferred for registration. Actual web hosting not used.
- Wider regression: 80 passed, 6 failed, 36 skipped of 122. All 6 failing legacy Security tests have the same missing policy approval errors on v1.0.194; skipped tests include unavailable historical Analytics releases and real Apache/export fixtures.
- Packaging suite: 23 passed, 1 failed, 1 skipped of 25. The failed test requires original MAL-12 v1.0.56 native test fixture, absent in this environment; same failure on v1.0.194. Explicit source inventory verification passed.
- Actual Smart Assistant ZIP, real SFTP transfers and complete Windows NSIS build were not tested. The new UI uses simulated IPC in Chromium. Not a production readiness certification.

Test logs and an actual Chromium test screenshot are included in qa-logs/v1.0.195. Run `npm run test:deployment-progress` and `python tests/module-deployment-v1.0.195-progress-browser.py` (Playwright/Chromium required).
