# WSET v1.0.192 – Unified Module Server Installation UI

## Scope
Move the existing module deployment operations from the global module library into the settings page of the active website's module. No changes to deployment engine, module manifests, templates, storage, publication workflow or specialized Analytics/Security installers.

- Shared server-installation component for eligible enabled universal modules and legacy Smart Assistant settings. Uses existing `serverDeployment` capability and selected signed release. No duplicate installer for Security or Analytics.
- Shows current website, connected SFTP profile, local version and server version only when reported by verification or successful deployment. No guessed server version. Unsaved universal module settings block deployment until saved.
- Rechecks active profile at click time; changed connection requires a fresh click. IPC accepts optional `expectedProfileId` and rejects a different profile before entering existing server-manager lock. Existing ownership, signature, integrity, confirmation and recovery checks remain in force.
- Global library retains local import, version selection, archive/restore and application-module configuration. Website configuration and reports are accessed under the corresponding module settings instead of duplicated in library cards.
- No new program resource files; packaging allowlist unchanged.

## Verification
- 25/25 Node deployment and SEO regression tests (with actual SEO v1.1.0 package).
- 25/25 packaging tests (with actual MAL-12 v1.0.64 source fixture).
- Actual renderer/component Chromium test: settings-only deployment, project/profile binding, modified target rejection, unsaved settings, cancellation, error, SFTP requirement, inactive/unsupported modules and specialized installer exclusion.
- Actual WSET settings navigation in Chromium: Smart Assistant and independent universal module; simulated IPC.
- Actual SEO v1.1.0 settings renderer; existing universal reporting, HTTP credential and private provisioning browser tests passed in settings context.
- Syntax checks and Electron Builder source inventory passed.

No actual server connection, production update or Windows NSIS build performed. Actual Smart Assistant archive and other unprovided module archives have not been individually verified. Compatibility limits of v1.0.191 still apply (including unknown DB migrations and changed HTML integrations). An older navigation smoke test attempted the removed library tab and did not reach the settings; a new focused test uses the current project selector and passed.
