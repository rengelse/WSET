# Universal localized sections (WSET 1.0.120)

Optional members on the existing `localized` setting definition, covered by the signed manifest:

```json
{
  "sections": [
    {"title": "Heading", "fields": ["title"]},
    {"title": "Document", "fields": ["body"]}
  ],
  "fillEmptyDefaults": true,
  "reviewMarkers": ["[[", "]]" ]
}
```

These members do not grant execution capabilities. `sections` contains 1–20 groups, each with exactly a plain title (max 100 characters) and nonempty field ID array. The groups partition the declared field IDs exactly; missing, unknown, repeated or additional members are rejected. Field IDs, normalized stored values, locale selection and translation provenance retain their existing formats. `fillEmptyDefaults` is opt-in and accepts only literal `true`; it restores only empty or whitespace-only localized values for which a nonempty same-locale default exists. `reviewMarkers` is an optional nonempty array of up to eight distinct plain strings (max 32 characters each). The existing required-field review tests for these literal markers in each active locale and emits `setting:locale:field:placeholder` for unresolved markers. The editor displays localized field labels and language names. Review signatures and security checks are not bypassed. Earlier modules without these optional properties keep their normalization and review semantics. WSET versions prior to 1.0.120 reject these additional manifest keys; update the host first. No module-specific branches or new publication permissions.
