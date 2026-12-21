# Universal Module Settings Layout — WSET 1.0.112

Universal contract v2 supports an optional signed `settingsLayout` member. It is presentation metadata only; the `settings` array still defines all valid values, defaults and types. No new permission, renderer code, HTML, CSS or module-specific adapter is permitted. Earlier modules without this member remain valid.

```json
{
  "settingsLayout": {
    "groups": [
      { "title": "General", "column": 1, "fields": ["title", "enabled_flag"] },
      { "title": "Choices", "column": 2, "fields": ["options"] }
    ]
  }
}
```

- `groups`: 1–20 groups, each with exactly `title`, `column`, `fields`.
- `title`: 1–100 characters of plain text, no markup or control characters.
- `column`: 1 or 2; columns collapse to a single vertical stack when space is insufficient. Group order within each column follows the manifest. Fields follow their declared group order.
- `fields`: nonempty list of setting IDs. Every declared setting must occur exactly once across all groups. Unknown, repeated or missing IDs invalidate the manifest.
- No layout member is accepted in v1 contracts. Existing v1 modules receive the same automatic renderer.
- Without metadata, ordinary settings appear in one group and multi-selects in a second group/column when present. Single-column content uses a compact width.
- Boolean fields use accessible native checkboxes styled as switches. Multi-select fields use searchable native checkboxes; search does not change selected values. Select all and clear all affect the entire field, not only filtered rows.
- The catalogue exposes layout metadata only from the selected validated module version. Layout is not written into site settings or the public settings JSON.
- Modules should continue using `configureUniversalModule` and the existing activation, version and trust controls. Saving an inactive module retains its previously saved settings, as before; activate and apply to save new values.
- The global module library remains a compact card view, not a second presentation of the declared layout. Legacy built-in settings routes remain unchanged.
- A module with this metadata must be signed again as a new package/version. Earlier hosts reject the new manifest member; deploy WSET 1.0.112 or later first.
