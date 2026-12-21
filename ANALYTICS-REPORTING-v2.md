# Universal Analytics Reporting – contract v2 (WSET v1.0.124)

## Negotiation and isolation
The authenticated GET `/api/analytics/report.php` remains read-only, uses HTTPS, the site-specific bearer token, `from`, `to`, optional `scope` and header `X-WSET-Analytics-Report: 2,1`. The same header is sent on anonymous/wrong-key security probes. An existing server may ignore the header and return the unchanged `wset-analytics-report-v1` response. The host accepts only v1 or v2. This is a host-side contract; a v1.5.0 website module must implement the producer and its backward-compatible fallback. Never put a read key in the collector or template.

## v2 response
Required: all existing v1 envelope fields and valid, complete v1 `rows`; `schema: "wset-analytics-report-v2"`, `complete: true`, `metrics: {}`. `scope` has the same rules as v1. Optional `series: {}`. Existing row validation, count overflow, identity, exact UTC period, timestamp, deduplication and size restrictions still apply. Reject `complete: false` instead of silently saving truncated data. Omitted extensions mean unavailable/unsupported, not zero. Extension values are period aggregates, not daily counters; never sum distinct visitors across reports or dimensions.

Each `metrics` entry is `{unit, state, value, samples?}`. Units: `count` or `milliseconds`, fixed by metric. States: `measured`, `partial`, `unavailable`, `disabled`. For measured/partial, value must be a nonnegative safe integer, including a real zero; optional samples is a nonnegative safe integer. For unavailable/disabled, value is null and samples omitted. Partial means known measured subset only; never present it as the full population. Values are data only, no scripts, formulas, arbitrary text, or remotely supplied definitions.

| Scope | Accepted metric identifiers |
|---|---|
| traffic | unique_visitors (count), active_duration_ms (milliseconds), active_duration_samples (count), sessions_with_submission (count) |
| real_estate | search_results_total (count), search_results_samples (count) |
| smart_assistant | response_duration_ms (milliseconds), response_duration_samples (count) |
| conversion | sessions_with_submission (count), eligible_sessions (count) |
| furniture | confirmed_furniture_enquiries (count) |

A measured conversion numerator may not exceed a measured denominator. Future producer must define eligibility, attribution, deduplication, consent and retention before supplying these values. Counts of events are not counts of persons. No session ID or individual event data is allowed in reports. `active_duration_samples` is the number of measured sessions, not duration samples per second; `search_results_samples` is the number of searches whose exact result count was measured; `response_duration_samples` is the number of turns with measured duration.

Each `series` entry is `{state, samples, rows:[{value,count}]}`. Same states. Rows use closed codes, have unique values, and sum exactly to samples (safe integer) for measured/partial. Unavailable/disabled requires `samples:null, rows:[]`. Each distribution is independent; no summation across distributions. Max 80,000 extension breakdown rows combined, within the existing 16 MiB full-response ceiling.

| Scope | Series and codes |
|---|---|
| traffic | country (two uppercase letters, use ZZ for unknown); landing_page, exit_page (existing safe page identifiers); acquisition_channel (direct, organic_search, paid_search, organic_social, paid_social, email, referral, display, other, unknown); campaign_channel (paid_search, paid_social, email, display, affiliate, other, unknown) |
| real_estate | floor_area_band, plot_area_band (lt50, 50_99, 100_149, 150_199, 200_499, 500_999, gte1000; m²); search_result_band (zero, 1_9, 10_49, 50_99, 100_499, gte500); map_search (yes, no) |
| conversion | verified_property_submission (positive numeric catalogue IDs, 1–16 digits) |
| furniture | confirmed_enquiry_by_package (validated safe package IDs) |

Source producers must only emit actual configured IDs, not arbitrary user content. No IP, URL, raw UTM value, query text, coordinates, email or chat content. For v2, `metrics` and `series` are stored with the existing snapshot and retained when reading the cache. Existing UI and CSV use only the legacy aggregate rows; v2 display and export are deferred to WSET v1.0.125. This version does not invent data not provided by the server. The allowlist is intentionally closed: compatible new module versions need no host change; a fundamentally new metric/dimension or schema may need deliberate contract evolution. No arbitrary remote extension execution.

## Synchronization
`analyticsCached(days,'all')` and `analyticsSync(days,'all',requestId)` use the existing authorized IPC and cancellation lifecycle. The host chooses scopes from project settings (and selected module capabilities for network reads). One UTC period per batch. Each scope is validated and committed separately to its existing local SQLite table, scoped to site and origin. No cross-site or cross-period merging. Older generatedAt snapshots for the same period are rejected. A failure does not discard prior valid data or stop other compatible scopes; a failed security access probe blocks subsequent network reads. Security verification scopes are reused within the existing 24-hour window without extending earlier expiry. On a cache read, only matching-length periods ending on or before the requested end are eligible. Same-period snapshots under five minutes old are cached; earlier periods or older timestamps are stale. Successful refresh status only if every enabled scope succeeds. Missing cache has no number; errors with a prior snapshot retain it as stale. Disabled scope has no visible measurements. A successful validated empty v1 report means zero **recorded** events, not proof of correct website collection. Scope status is batch/runtime metadata, not a guarantee of actual visitor coverage.

The current dashboard starts the batch on open, period change, manual refresh and its existing 5-minute timer; switching views reuses the latest batch instead of requesting every scope again. Existing single-scope IPC calls remain supported. Cancellation prevents later commits but already committed valid scopes are retained. Existing cache retention (180 days from start date) remains unchanged. Snapshots are individually atomic, not a global cross-server transaction. No server-side pagination, ingestion or new analytics collector changes in this release. Production database, PHP endpoint and signing are next module tasks.
