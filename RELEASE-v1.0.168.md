# WSET v1.0.168 – Universal Operation Progress & Template Update Feedback

Baseline: WSET v1.0.167. No template/module changes.

- Real backend phase events for template preparation and commit, including actual verified file counts for copy operations. Progress bar shows completed checkpoints, not elapsed time or estimated total work. The isolated build reports its existing progress messages. The reusable UI consumes only matching operation events and unregisters listeners on completion/cancellation/error.
- During preparation and commit the dialog cannot be closed; the existing application lifecycle and transactional backup/activation logic are preserved. Completion requires backend success and frontend project activation. No remote publication is performed.
- Review items remain advisory. Per-category instructions and a dedicated review filter explain how to check the candidate. Existing single explicit approval is retained. Actual blockers are not bypassed. No data or style is automatically discarded.
- Static new progress labels included in the UI language dictionary; dynamic progress and detailed review explanations remain Norwegian in this release.

## Verification
- 4 new Node transaction tests passed, using real local filesystem copy/rename with a simulated build callback.
- Chromium tests passed for new progress/review behavior and existing template-switch workflow using mocked IPC.
- Legacy regression: 5 passed, 3 failed at import (legacyRenderer / restoreMissingTemplateRuntime exports absent), 2 skipped (native fixture absent). Identical counts reproduced on byte-verified v1.0.167 baseline.
- Source allowlist, syntax and ZIP integrity checked. Native Electron/Windows execution, production QuickJS renderer and full npm/Astro build were not verified. No full test suite run.
