# WSET v1.0.42 – FTP Performance & Intelligent Synchronization

## Improvements
- Manual FTP, FTPS and SFTP file transfers now support independent parallel sessions (1–8, default 4). FTP commands never run concurrently on the same control session. Additional SFTP connections reuse the approved host fingerprint; FTPS certificate verification is unchanged. If additional connections are refused, the job continues with the available sessions.
- Added three transfer modes: synchronize changes, missing files only, and transfer all. Synchronization is the default in the file manager. Existing server files without a trustworthy previous receipt are transferred rather than assumed identical. No automatic deletion is performed.
- Persisted transfer receipts are isolated in the existing per-project server settings, keyed by profile, endpoint and paths. A skip requires matching local SHA-256, file size and server modification time from a previous completed size-checked transfer. Missing or changed metadata prevents skipping. Receipts are not a cryptographic remote-content verification: changes made externally with unchanged size and timestamp may be missed. Use Transfer all if exact re-upload is needed.
- Parent directories are prepared before file workers. Directory listings are reused for the initial plan. A fresh remote listing checks both the temporary file and destination before commit; the final file is size-checked. Local checks use lstat instead of rescanning entire directories. Fully unchanged uploads do not open additional connections.
- Retry targets remaining failed/cancelled/conflicting entries instead of retransferring completed files. No byte-level resume for partial files; interrupted files restart from the beginning. Temporary files may remain if a connection is lost before cleanup.
- The queue shows processed items, aggregate active speed, approximate remaining time, transferred bytes, skipped items and errors; scroll position is retained during status updates.
- Manual uploads from the project Publish workspace preserve existing config and storage files and exclude storage/analytics entirely, including in Transfer all mode. Updating live storage (including owned-property XML) requires the existing dedicated publication workflow or an explicitly controlled manual operation outside Publish. Manual FTP is not a transactional deployment and cannot automatically protect arbitrary remote paths selected by the operator. Managed publication remains unchanged, including its SHA-256 verification and rollback protections.

## Quality assurance
- Broad regression run: 458 passed, 0 failed, 16 skipped (474 total). Started before the final small transfer optimization and two additional test cases; affected functions were retested in the final targeted suite.
- Targeted core and compatibility tests: 37 passed, 0 failed, 1 skipped (38 total), including nine FTP performance tests. Existing mock listing now tolerates unrelated entries disappearing during a concurrent rename, as a real listing snapshot would.
- Chromium file-manager test passed at four viewport widths with simulated IPC.
- 147 JavaScript source files passed syntax validation; 178 installation manifest paths verified.
- Controlled local benchmark (48 small files, simulated 8 ms delay per command): 2.581 s with one worker, 0.738 s with four, 0.137 s for a subsequent unchanged synchronization. 97 / 98 / 2 listing calls respectively. No file uploads in the unchanged run. A second run on the final test suite measured 2.345 s, 0.722 s and 0.126 s respectively. These are not measured hosting speeds.

## Limitations
- Live FTP, FTPS, SFTP, Windows Electron and hosting acceptance remain outstanding. The benchmark uses a filesystem-backed mock transport; no claim is made about real network throughput or protocol-server compatibility.
- First synchronization after upgrade establishes receipts, and may transfer all unprotected files again even if already present. Subsequent runs can skip files with matching receipts. Native server hash comparison and partial-file resume are not implemented.
- The planned Analytics technical audit is deferred. No changes to website templates, Smart Assistant, Website Analytics or Translation Engine are required.
