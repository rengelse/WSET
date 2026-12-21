# WSET v1.0.225 – Publication Workspace & Granular Access Control

Based on v1.0.224. No change to License Manager, Universal License Server or WSET program entitlement manifest.

- Contact form moved into Nettsted; existing permissions retained.
- Publication available with `project.manage`, with four content cards. Full generation, website publication, folder/export and restore actions retain `website.edit` and project PIN protection. Inactive catalogue cards remain visible but disabled. Locking/expiry keeps Publication open.
- Restricted operators can connect to an existing project-scoped FTP/SFTP/FTPS profile with saved credentials and use the managed publication dialog. The managed route does not allow creating/editing a profile, raw file access or an arbitrary host or destination. The server verifies the profile's configured roots. Profile setup and credentials remain administrator responsibilities. No credentials are added to exported projects.
- The existing publication transaction, confirmation, fingerprint checks and XML preservation policy are reused. Prepared file preview shows up to 1,000 filenames; existing Server / FTP workspace remains available for authorized editors.
- Languages follows the same entitlement and PIN checks as website editing. Language mutations and import/export/entries IPC are protected. On lock/expiry the language workspace is closed; the application-interface language selection is unchanged.
- New core page text is localized in Norwegian, English and Spanish.

## Validation
- Syntax checks for changed JavaScript and IPC sources.
- 38 selected Node test cases: 24 passed, 0 failed, 14 skipped (optional fixture/environment cases).
- Chromium UI tests with simulated IPC for full and restricted licenses: both passed. Tests cover layout, PIN, contact placement, four content publication starts and managed connection.
- Not validated against a physical Windows installer or live FTP/SFTP/webhotel. Actual server profiles and project data were not provided for live tests. No test operation was sent to a real server.
