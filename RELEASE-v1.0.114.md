# WSET v1.0.114 – Unified Rendering Architecture

Development candidate based on v1.0.113. First reviewed renderer pack: MAL-12 Mediterranean Essence v1.0.40. No changes to the MAL-12 source archive or its approved design.

## Implementation
- WSET Preview and template gallery select the reviewed renderer through the existing renderer registry; exact MAL-12 v1.0.40 is supported without descriptor migration. The reviewed renderer uses the same source modules as the template's offline rendering, rather than the generic legacy projection.
- Trusted source pack is part of the WSET application package. Imported project code is never loaded as an executable renderer by the editor. Source and template identity checks fail closed on mismatches. Existing templates without a reviewed pack continue to use the compatibility renderer.
- Export checks generated static header/footer markup against the reviewed renderer before WSET publication postprocessing. Only known asset relocations are normalized. A shell mismatch stops the operation. This does not certify the full PHP or Astro runtime.
- Global footer overrides preserve nested native legal navigation. Explicitly configured legal dialogs are additive where a native legal group exists. Existing native links are retained; review overlapping legal topics in real projects. The older global settings are not a complete template-specific footer configuration interface.
- WSET's editing annotations, style overrides, module assets, preview data and independently generated catalogue runtime remain separate layers. Furniture uses the native reviewed shell and the existing WSET catalogue projection for the main content; live PHP catalogue parity is still an acceptance task.

## Verification
- Full Node test suite with actual MAL-12 v1.0.40 source and offline baseline: 742 tests, 583 passed, 0 failed, 159 skipped. Four new regression tests passed. Baseline v1.0.113: 738 tests, 579 passed, 159 skipped, 0 failed. Raw suite log in `qa-logs/v1.0.114-regression.txt`.
- All 99 static language routes: exact raw HTML equality between reviewed pack and original template renderer; header/footer equality with the generated offline HTML. 96 non-furniture routes passed WSET text/section structure validation. Tampering rejection tested.
- Real WSET loopback preview HTTP: 99/99 language routes returned 200 with native footer; stylesheet 200; project JSON and renderer source requests 404. See `qa-logs/v1.0.114-http.txt`.
- Source inventory checked by existing packaging regression. Full Windows Electron installer, visual browser regression, fresh Astro production build, live PHP/property XML/booking and FTP/SFTP publication not verified here. Node 22.16.0 is below the package's declared minimum, and installed app dependencies are unavailable. Skips are not passing tests.

## Scope and next gate
This is a reusable reviewed-pack contract, not full convergence for all templates. The implementation keeps a trusted, hash-verified copy of the renderer in WSET; additional or changed renderer sources require a reviewed pack release. It does not automatically execute arbitrary template JavaScript in the WSET main process. Legacy compatibility remains intentional. MAL-12 v1.0.41 – Preview & Publication Parity should validate actual installed Editor, complete production generation and runtime parity, including global settings and dynamic modules. See UNIFIED-RENDERING-CONTRACT-v1.md.
