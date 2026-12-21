# WSET v1.0.165 – Analytics UI/UX Completion

Base: WSET v1.0.164. Website Analytics v1.5.3 and website templates unchanged.

- Furniture dashboard: four existing KPIs, chart-first layout, activity ranking dropdown, compact table and evidence-based insights. No invented production metrics.
- Summary (formerly Reports): actual site results, four report types, report options, PDF preview, XLSX and CSV export and local report history. Existing PDF document layout retained; native PDF preview opens separately.
- AI property identity: reuse matching catalogue metadata across compatible report snapshots, retain unresolved IDs; ambiguous matches rejected.
- PDF and XLSX generation archives a new immutable snapshot in project Reports/ with individual JSON metadata and SHA-256. Existing CSV export remains separate. History supports opening and saving copies. Project backup and editable project export include archived reports; template export and publication input fingerprint exclude them.
- XLSX uses numeric cells and text, no new dependencies, no formulas. Basic workbook headers/technical categories are not fully localized. No report scheduling or report usage tracking.

## Validation
- Browser: all nine tabs with simulated authorized Electron IPC and validated PHP report fixture; additional controlled test data. Five viewport widths, furniture rankings, history controls, AI catalogue fallback and previous regressions passed.
- Regression: 63 passed, 2 pre-existing suite import failures (furniture-analytics-v1.4.test.mjs and template-switching-rc52.test.mjs; reproduced on unchanged 1.0.164), 1 skipped optional project fixture.
- New archive tests: 3/3 passed (immutability, integrity, backup/restore, template exclusion, publication fingerprint, symlink rejection).
- XLSX independently opened with openpyxl; numeric KPI cells and text-only formula-like comment verified.
- Source inventory passed.
- Native Windows/Electron dialogs, live production reports, and full installer build remain unverified. Production ID resolution depends on available exact catalogue matches. Template-switching legacy suite remains unverified.
