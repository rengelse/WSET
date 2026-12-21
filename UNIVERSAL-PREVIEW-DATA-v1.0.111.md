# Universal preview data — WSET 1.0.111

Additive extension to universal module v2. No currency provider, exchange-rate parser or module-specific ID is registered in WSET. The former host currency engine, command, setting validation, fixed settings page, script injection, preview routes and publication stage have been removed. Neutral original-price markup from 1.0.110 remains independent of any module. There is no automatic migration of old test-project currency settings; a leftover unknown field is inert and is no longer transferred on template changes.

## Contract

An active website module may extend its signed manifest:

```json
{
  "website": {
    "preview": true,
    "dynamicPages": true,
    "previewData": [
      {"name":"reference","url":"https://api.example.com/reference.xml","format":"xml"}
    ]
  },
  "permissions": ["website.preview", "website.dynamic-pages", "website.preview-data"]
}
```

Additional permissions required by other declared module capabilities must still be listed. `previewData` is optional, requires `website.preview`, and accepts one to four unique sources. Each contains exactly `name`, `url`, `format` (`xml` or `json`). Name is a lowercase identifier with a maximum length of 40. The URL is a fixed canonical public HTTPS hostname/path, without query, authentication, custom port, fragment, IP literal or local/internal hostname. URLs are listed in the content-bound preview consent dialog. The existing publisher, signature, selected release and project activation checks remain mandatory. A new version with changed content requires a new preview grant.

Module browser code requests `GET /__wset-module-data/<module-id>/<name>` from the loopback preview origin. The preview resolves the source from the approved manifest; caller-supplied URL, query, headers, or body are never forwarded. Unknown/disabled/revoked/unapproved resources return 404. Cross-site requests with Sec-Fetch-Site cross-site are rejected; POST is not supported. The returned data is XML or JSON, not executable module code. PHP does not run locally. The data path is preview-only and never emitted in the publication package. Website modules must implement their own approved PHP endpoint or other deployed data source.

## Network and cache boundary

- HTTPS GET to the exact signed public source, certificate verification, no redirect following, no cookies, credentials or project data.
- DNS resolution restricted to IPv4; reject private, loopback, link-local, carrier-grade NAT, special-use/documentation and multicast ranges. The checked address is pinned to the actual connection. IPv6-only sources are not supported.
- Five-second whole-request bound, 64 KiB maximum body, exact expected content family, no compressed content, reject invalid JSON and XML DTD/entity declarations. Module validates data semantics, dates and values. This is a public data transport, not a complete sandbox for approved browser code.
- In-memory cache, five minutes on success and one minute on failure; bounded to 64 entries and eight simultaneous upstream requests, coalescing identical sources. No persisted rate data or credentials. Failure returns 503; a consumer must preserve its original display when data is unavailable. Project root and current approved source are rechecked before sending a successful asynchronous response.

## Acceptance

The generic host contract has been verified with an independently signed unknown module ID and actual HTTP requests. Currency & Pricing 1.0.1 separately declares its ECB XML source and validates/uses it in its own browser code. The host does not name that module or parse exchange rates. Published PHP and private cache remain module-owned. Live ECB connectivity has not been verified in this environment. External MAL-01–11 archives are not available for full neutral-price contract testing. See release notes for acceptance limits.
