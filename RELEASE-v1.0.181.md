# WSET v1.0.181 – SMTP Authentication Compatibility & Diagnostics

Baseline: v1.0.180. Scope: local contact SMTP authentication and diagnostics only, plus version metadata and tests. No template, publication-engine, CSS, or unrelated module modifications.

- Parse exact AUTH capabilities after verified TLS, including AUTH= and multiple lines. PLAIN supports initial and continuation responses. Attempt LOGIN once if PLAIN returns a final 500/501/502/504/535 and LOGIN is advertised. No retry on temporary failures, disconnect, or TLS-policy failures.
- Keep certificate verification and minimum TLS 1.2; report stage, reply code, enhanced status and auth method without raw replies, credentials or encoded credentials. Existing project-scoped encrypted password store unchanged; use the stored password as-is, including UTF-8 and whitespace.
- Local test uses the current project settings and can run in demo mode without saving. Explicit local send is a real test email. Live test, install/repair, and publication rules are unchanged. Local success is not proof of delivery from the web host.
- No dependencies added. No change to server-side MAL-12 SMTP library.

QA: 57/57 selected Node tests passed (including real local TLS/STARTTLS fixture servers with generated test certificates, mock publication/repair, packaging inventory, password store); browser regression passed with mocked IPC, including demo/dirty local testing and existing layout. Electron Builder config loads successfully. Node runtime used: 22.16.0 (below declared project minimum 22.23.4). Windows installer build and real Alwaysdata authentication/receipt not executed. The alternative AUTH method may resolve 535, but live cause remains unverified. TLS fixture tests require OpenSSL CLI (test only, not an application dependency).
