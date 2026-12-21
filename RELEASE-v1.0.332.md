# WSET 1.0.332 – Native MediaELX Integration & Feed Reliability
Baseline: WSET 1.0.331, Property Service 0.4.10. New Property Service: 0.4.11.

## Root causes and changes
- XML-M 1 was rejected because the XML reader only recognized kyero/redsp headers, required new_build, and treated type as scalar. The new MediaELX adapter recognizes xml_mediaelx/feed_version=1 only for MediaELX/Existing, preserves the source tree, and normalizes multilingual type, pool and features. Missing new_build is accepted only for XML-M in the approved Existing scope; explicit contradictory values and non-sale posts are rejected. Kyero 3 and RedSP contracts are unchanged.
- Existing canonical publication and public allowlist remain unchanged (except runtime version allowlist). Commercial data and supplier URL stay private. Source values are retained even when inconsistent. No inferred country, no artificial translations. XML-M plans/videos/360 fields are retained privately; populated examples were not supplied and their public mapping is not verified.
- Feed status polling previously skipped whenever focus was within the settings panel and only polled while locally known active jobs existed. The new poll reads authoritative server rows, updates status without overwriting editing input, and detects new/cancelled/completed jobs. Latest job metadata is returned separately from active jobs. Configuration changes still fence incompatible jobs; a new fetch is not automatically triggered by a settings save.
- Temporary DNS/connection failures get up to three attempts with backoff and validated address rotation, within a 180-second transport budget (DNS resolver time is controlled by the host). No retry on invalid XML, TLS certificate failure or private network resolution. Existing per-category locks and resource ceilings remain. Interrupted URL jobs may be recovered with at most three worker claims, only for current enabled feed revisions; uploads are not recreated. Existing cron workers remain necessary. No new jobs, adapter or API key required.

## Verification
- Actual provided XML: 2 properties, 60 top-level fields each, 88 image URLs. Independent XML tree extraction then real PHP normalization, canonical projection and public projection: 23 assertions passed. Both conflicting source descriptions are left intact.
- 54 targeted Node tests passed, 1 explicitly skipped (PHP XMLReader absent). Two Chromium scripts passed with simulated IPC, including focused URL, queued/cancelled/completed and source URL preservation. PHP/cURL transport and MariaDB not live-tested; not a full regression test or Windows build.
- The server upgrade script checks the original supplied XML against the candidate runtime using PHP XMLReader BEFORE switching the runtime. The script aborts if this fails. Sample and verification script remain in private extracted update folder, not www. The separate server ZIP is identical to embedded tar payload except README.
- No MediaELX Kyero example supplied; existing Kyero profile/normalization tested, not real MediaELX Kyero feed. No change of MAL-12 or schema. Actual Alwaysdata end-to-end verification still required.

## Deploy
Pause existing property cron jobs, close WSET, ensure ongoing jobs finish and take database backup. Upload the separate server ZIP to /home/cbpms; run:

```
cd /home/cbpms
unzip -o WSET-Property-Service-v0.4.11-UPDATE.zip
bash /home/cbpms/Property-Service-v0.4.11-UPDATE/upgrade.sh
php /home/cbpms/app/property-service/wset-recovery-probe.php
```

Resume existing cron jobs after success. The update preserves existing feed IDs, settings, snapshots and published data. Do not create duplicate tasks. Test each feed with its actual configured URL, not merely DNS. Both New and Existing may be enabled together.
