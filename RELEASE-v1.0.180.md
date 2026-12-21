# WSET v1.0.180 – Contact Form Settings Layout

Baseline: WSET v1.0.179. Approved contact form mockup implemented as four cards: form/privacy, SMTP settings (including password), local/live tests, and web hosting installation. Responsive grouping is based on the available panel width. Existing WSET navigation, colors, buttons, settings and server behavior are retained. Provider preset remains an explicit apply button, and the active server profile and company email remain read-only. Test results continue to distinguish server acceptance from verified inbox delivery. New section headings and explanatory copy support the three editor UI languages. Security help is expanded by default, but can still be collapsed.

No changes to SMTP credentials, backend, IPC, publication, templates, project schema or other workspaces. Existing source inventory rules remain unchanged.

QA: 16/16 targeted Node tests passed; Chromium renderer test with mocked IPC passed including four section titles, action hooks, read-only fields, local/live separation, preset, password storage interface, repair target, disconnected state, 1600/1200/1040/860 viewport widths and translated headings. Source inventory and Electron Builder config loaded successfully. Actual Windows build, live SMTP and web hosting deployment not performed in this environment.
