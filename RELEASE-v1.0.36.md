# WSET v1.0.36 – Publish Workspace & Backup Integration

## Improvements
- Materialises the verified public and private website exports into the project's `Publish` directory.
- Preserves the selected public web root (`www`, `public`, or `public_html`) and all required private deployment directories.
- Creates a complete timestamped deployment ZIP in `Backup` with a SHA-256 integrity sidecar.
- Stages and validates generated files before replacing the previous Publish workspace; retains the previous workspace on handled failures.
- Adds local restoration of verified publication backups without modifying the editable project.
- Defaults the local Server / FTP panel to the active project's Publish directory and resets navigation after project changes or successful generation.
- Simplifies the generation dialog and adds shortcuts to Publish, Backup and Server / FTP.
- Retains split deployment ZIPs in `exports` for legacy manual export and existing transactional direct publication.
- Excludes generated workspaces and publication backups from editable project archives, duplication and source fingerprints; preserves backup history across template switching.

## Workflow
Generate Website creates the local deployment workspace and its backup. It does not upload files automatically. The private directories must remain outside the public web root. Direct publication continues to use verified split ZIPs and its existing server-data protection policy. Manual FTP transfers do not apply that policy automatically. Restoring a backup changes the local Publish directory only; regenerate before using transactional direct publication. Manual edits to Publish are not incorporated into the verified split archives.

Backups are generated deployment snapshots, not editable project backups or backups of the live hosting database. Keep the ZIP and its JSON sidecar together for WSET restore. No automatic retention or deletion has been introduced. The combined ZIP is subject to existing archive limits (512 MiB archive, 65 MiB per file, 1 GiB expanded data, 12,000 entries).

## Quality assurance
- Full regression run: 441 tests, 425 passed, 0 failed, 16 skipped, before final small changes.
- All ten real templates passed offline deployment comparison; 15 focused tests passed in that run.
- Five targeted core tests passed after the final backup staging changes.
- Six template-switch tests passed, including preservation of publication backup history.
- Chromium workflow test passed after final UI changes, using mocked Electron IPC.
- Two offline Nordic Modern exports verified Smart Assistant enabled and disabled; Translation Engine excluded.

The entire regression suite was not rerun after the final small changes. Full Astro production builds, real FTP/SFTP hosting, Windows Electron installation, physical power-loss recovery and native runtime acceptance remain outstanding. The local Node version is older than the package's declared minimum. Existing universal Smart Assistant direct-publication restrictions remain in place.

No changes to distributed website templates, Smart Assistant or Translation Engine.
