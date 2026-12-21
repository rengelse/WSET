# WSET v1.0.287 – Property Service Integration (R4.4 test candidate)

Baseline: v1.0.286; server contract: Property Service v0.4.2. **Not production-approved.** This is the first integration candidate, not complete functional parity or removal of the legacy engine. The original application remains the default. No server files or database schemas are changed by this release.

## Installation and test mode (Windows PowerShell)

Close WSET. Extract FULL into a separate working folder, or overlay UPDATE onto a **copy of v1.0.286**. Use a separate development project/test register; do not use the production project. Run from the source root (existing WSET licensing and Electron dependencies must be configured as usual):

```powershell
$env:WSET_PROPERTY_SERVICE_TEST = '1'
npm run designer
```

If dependencies are not installed, use `npm install` in the source folder first (Node version >=22.23.4 per package). The regular launch without the environment flag uses the legacy WSET unchanged. Exit the test process before returning to normal mode, then `Remove-Item Env:WSET_PROPERTY_SERVICE_TEST -ErrorAction SilentlyContinue` in PowerShell.

Open the test project and Eiendommer. Connect using the HTTPS Property Service endpoint, the server project ID shown by the installer, and the development API token. For the current Alwaysdata test environment, URL `https://cbpms.alwaysdata.net/api/property-v2/` and server project ID `51bc051d-ecd5-4163-be9f-28cc19d85e93`. Obtain the token privately in your SSH terminal with `cat /home/cbpms/storage/property-service/api-token.txt`. Do not share it or use the database password. The token is not persisted by the WSET client; it is held in the Electron main process for the connected project/account session. The existing local license must grant project administrator and applicable property/import/feed rights. The development service token is not a substitute for production server-side per-user authorization.

## Test scope

- Existing WSET shell, stylesheet, main navigation, register/category tabs and table/detail panel pattern. Original stylesheet is identical to v1.0.286. The API test workspace has a subset of existing controls, not full visual or functional parity. No adoption of the R4.3 visual prototype.
- Server register reading, page cursors, basic search/filters, detail reads, selected/all-new publication plan (one feed at a time), batch confirmation/status and resume by plan ID, queue differences, basic review actions, revision-bound basic field/price editing, status changes and creation of own Used drafts. Project list/members (first page) and read-only supplier list.
- Server/API errors do not trigger legacy register fallback. Normal legacy property entry points, automatic legacy property jobs and website publication/restore are blocked in the test process. Return to normal mode for non-test work. This is not a production site preview.
- Feed refresh enqueues jobs only. Run `php /home/cbpms/app/property-service/worker.php` in SSH to execute the pending job; then use Kontroller køstatus. No CRON installed by this release. No automatic execution of failed single operations: if confirmation is lost, check the register/operation receipt before starting another operation. Retain the plan ID for publication resume.
- Missing: complete editor and existing field parity, all project actions, media upload and private binary preview, feed configuration editing, automatic worker scheduling, full exports, production license integration, automatic sold status, public website integration, and complete removal of legacy code. Normal register filter includes drafts/archived when all statuses selected. No production approval.

## Verification

36/36 targeted Node tests (8 new, 28 legacy); 6/6 mocked Chromium DOM integration scenarios; 3/3 legacy Chromium scenarios. JS syntax checked. Existing CSS unchanged. Tests do not run a full licensed Windows Electron session and have not connected to the live Alwaysdata API; local tests use simulated responses. No live WSET latency measurements yet. Next gate is connection + read-only register/queue verification against the existing test server, then controlled writes. Do not publish the production website from this mode.

Logs: recovery/V287. UPDATE requires exactly v1.0.286 as baseline; merge into a copy. FULL is source, not a Windows installer.

## Packaging correction (same version; original candidate could not build)

Registers both Property Service program files in `build/app-files.json` and corrects the footer version. Adds a regression test for the two files, isolated staging, and fail-closed package verification. Corrected FULL and UPDATE supersede the original 1.0.287 source archives; UPDATE may overlay either v1.0.286 or the unbuilt v1.0.287 candidate. Existing license configuration and runtime logic are unchanged. 32 targeted tests passed; actual Windows NSIS build remains to be run. The wider standalone template-preview test needs the external MAL-12 v1.0.91 fixture, not available locally.
