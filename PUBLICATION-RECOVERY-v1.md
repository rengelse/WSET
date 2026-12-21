# WSET direct publication – recovery procedure (v1.0.22)

## Before publishing

- Verify the account directory is outside the document root. Keep `config/`, `storage/`, databases and other server-managed content outside the public web directory.
- Put the website in maintenance mode and pause cron jobs and other writers. WSET does not configure the server's maintenance mode or lock the PHP application's separate write mechanisms.
- Keep a hosting-provider backup. The staged activation is a sequence of file renames, not an atomic website switch. The host must support listing hidden files, reading files back, creating directories, uploading and renaming across the account and webroot on the same filesystem.
- The first successful publication establishes a private `.wset-publication-ownership.json` in the account directory. Files from older WSET versions which have no ownership evidence are not automatically deleted. Verify the existing removal instructions and remove legacy files manually where needed.
- A different project identity or webroot cannot automatically take over an existing ownership manifest. Resolve ownership explicitly with the server administrator; do not edit it simply to bypass the protection.

## Normal interrupted operation

WSET stages all changing files and verifies SHA-256 before moving the original files. It attempts to reverse activated files if the operation fails or is cancelled. If rollback and cleanup succeed, the old files are restored and the remote lock is removed. Cancel requests wait for the active network operation to finish so the connection can still be used for rollback.

## If manual recovery is required

1. Keep the site offline and all writers paused. Do not start a second publication or use the manual file manager to delete the lock before recovery.
2. The failed queue entry identifies the remote `.wset-transfer-publication-lock` directory and local JSON journal. The journal is saved under the WSET server-profile settings directory in `publication-recovery/`. Copy the journal and the entire server lock directory to a safe local location using SFTP/FTPS, and keep a hosting backup before modifying anything. Verify the profile, account, and journal match the actual server.
3. Read `commit`. If it is `false`, reverse the actions in reverse order. For each `activating` or `activated` action, compare the current live file, the recorded backup and staged files against the SHA-256 fields `before` and `after` (null means absence). Restore the original only when the backup is present and matches `before` and the live file matches the transaction's new content or is absent. For a previously absent file, remove it only if it matches `after`. An already restored live file can be left unchanged. If the contents disagree, stop and have the administrator reconcile the conflict; never overwrite external changes. `prepared` actions were not activated by WSET. `rolled-back` actions should already match `before`.
4. If `commit` is `true`, verify every live file matches `after` (including absent paths for removals). The transaction was recorded as committed; do not roll back based only on a cleanup error. Reconcile any mismatch before proceeding.
5. Verify public files and private application files, configuration, XML, database, application endpoints and cron behavior. Delete only the transaction's staged/backup files after recovery has been verified. Remove the now-empty lock directory and archive the journal. Resume normal website access and cron only after functional checks.

There is no automatic reconnect/recovery wizard in this release. A connection loss, external file modification, host rename limitation, or forced termination can require manual administrator intervention. Local journals are synced before activation, but server-side filesystem crash durability and host backup behavior have not been tested.
