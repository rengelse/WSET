# WSET v1.0.248 – Persistent Editing Session & Streamlined Workflows

Base: distributed WSET v1.0.247. MAL-12 v1.0.79 and program manifest unchanged.

## Editing session
- A successful same-project template update/switch/rollback may carry an existing unlocked lease into a fresh IPC session only when the same project ID, directory, PIN record and editing rights are retained. Ordinary project selection, user logout/revocation and explicit lock do not inherit access. An expired lease or changed PIN record cannot be revived. No default timeout, as before.
- Renderer accepts the new project state without asking for PIN against the stale IPC session.

## Workflows
- Template compatibility/candidate preview is preserved. Removed the extra checkbox and separate pre-build approval. The one main-process confirmation authorizes exact fingerprinted build inputs in the isolated build copy before executing project code. Cancellation discards the candidate; successful activation closes the modal and the existing toast reports success. Original backup, file validation and rollback remain unchanged.
- Build trust approvals are scoped to the authenticated account client and exact root/code digest. A successful template build registers that exact digest for the activated project. Different build inputs still require approval. Dependency preparation is part of Generate/Update and uses the existing validated npm installation with lifecycle scripts disabled. If a newly generated lock or other fingerprinted inputs differ, another approval is deliberately required before execution.
- Ordinary selected property approval/publish and individual price/fact changes no longer request redundant confirmation. Identity links, stale drafts, explicit deletion/rejection, and separate visibility/status decisions keep specific safeguards. Authorization, activation, stale-selection validation and server transactions are unchanged.
- FTP synchronization mode bypasses the ordinary transfer confirmation; manual overwrite, deletion, server trust and full publication confirmations remain.
- No additional mal, module, license, permission, PIN-storage or server changes.

## Validation
- Selected Node tests: 168 total, 163 passed, 0 failed, 5 skipped. Seven new focused tests. Includes existing build trust, dependency checks, template transaction/rollback, project PIN, account PIN, FTP, property approval and production export.
- Browser tests: template-progress, template-switching, template-versions (real UI JS/CSS, mock IPC). Three existing test scripts adapted to intended UI interaction.
- Source inventory and electron-builder config load checked. No full Windows NSIS build, live Electron main-process interaction, real Astro build or production server testing performed in this environment.
