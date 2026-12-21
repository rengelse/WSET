# WSET v1.0.121 – Unicode Renderer Compatibility Hotfix

Baseline: v1.0.120. User reported `[WSET_RENDER_GUEST] Isolert malrenderer feilet: SyntaxError: invalid escape sequence in regular expression (renderPage / no / home)` in Preview and publication.

## Root cause and scope

All four supplied template releases have the same valid Unicode regexp in `src/lib/template-editor.mjs`, including the `\-` character-class escape. The bundled quickjs-emscripten 0.31.0 dates from September 2024, before the upstream QuickJS fix `regexp: allow [\-] in unicode mode (#373)` dated 2025-03-13. This is a specific, strongly supported explanation of the reported error; the installed guest runtime could not be executed here.

The universal graph compiler now uses Acorn's already-validated regexp literal tokens to normalize only `\-` in `u`-flagged patterns to the equivalent `\x2d`. Paired escaped backslashes, other escapes, non-Unicode regexps, strings and comments are left untouched. Rewrites are applied in descending source offset order. The normalized regexp source representation changes, but character matching and flags remain unchanged. This fix does not cover dynamically constructed RegExp patterns or unrelated newer ECMAScript syntax. No changes to original source files, manifests, template versions, module contracts, runtime dependency, bridge, limits or security isolation. No unisolated production fallback.

## Verification
- Full local regression: 596 passed, 0 failed, 175 skipped (771 total).

- Focused integration: 14 passed, 0 failed, 2 skipped. Includes all four real template archives, unknown template import/update, 228 raw route comparisons and publication shell checks in trusted Node harness, and new Unicode compatibility regression. That regression compares matching across the entire BMP, U+10000 and representative strings; it also covers escaped backslashes, ranges, unchanged non-Unicode patterns, comments and strings.
- Actual QuickJS WebAssembly execution is not available here: npm registry resolution fails (EAI_AGAIN). Two real WASM tests were skipped; actual Windows/Electron Preview and complete production export are not confirmed. The mandatory real runtime gate includes the new regression test.

## User verification

Install/build normally from this source with the existing project and templates. Test Preview first, then Generate website. No re-import or manual verification setup is required for normal use. If another error appears, provide the exact message. Back up the existing project before updating. Do not regard this as production acceptance until actual rendering and export succeed.
