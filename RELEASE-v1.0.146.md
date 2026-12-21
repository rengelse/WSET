# WSET v1.0.146 – Publication Error Diagnostics

Targeted diagnostic candidate based on v1.0.145. The user's actual error `Ugyldig HTML-attributt i img` persists after the MAL-12 v1.0.59 fix. The exact project and emitted document are not available. This is not a claim of root-cause repair.

## Changes
- Attribute tokenizer errors now report pipeline phase, relative publication path, line, column, offending character category, element name, last recognized attribute (not necessarily the cause), and zero-based tag position. No original attribute values or HTML snippet are added to the diagnostic.
- Raw Astro layout, universal module insertion, post-module layout, asset versioning, security parity, final layout, and preview injection pass document/phase context.
- PHP diagnostics map offsets back to original source, including separate opening/closing shell files.
- Strict validation remains unchanged; preview head-only handling from v1.0.145 is preserved. No new dependency, module contract, template or user data changes. Version and statusbar updated.

## Testing
`npm run test:publication-integrity` with available MAL-12 v1.0.56, MAL-12 v1.0.58, signed Privacy & Cookie Consent v1.3.2, rental and furniture fixtures: 38 tests, 36 pass, 0 fail, 2 skip (missing pre-/post-protection and staged public ZIP fixtures). Six new diagnostic tests pass. Node 22.16.0, below declared minimum; native template integration via test VM. No Windows installer, production QuickJS or real project export validated. Full regression not run for this diagnostic change.

## Next action
Keep MAL-12 v1.0.59 and current module settings. Reproduce export and capture the entire new error. Alternatively provide the current project/website.json (remove private credentials if present) and exact active template metadata. Do not disable validation or modules as a substitute for finding the root cause.
