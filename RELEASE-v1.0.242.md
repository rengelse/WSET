# WSET v1.0.242 – Password Vault PIN Authentication

Password Vault v1.0.1 – Simplified Secure Access. Based on the delivered v1.0.241 source. No new license rights or project/template changes.

## Behavior
- New vault: exactly six decimal digits, including leading zero, with confirmation. Separate from editing PIN. Existing 15-minute vault lock and persistent editing session remain unchanged.
- Existing v1.0.241 vault: first unlock requires previous master passphrase plus new PIN and confirmation. Authenticated legacy data is read before replacing the original envelope atomically; wrong code/mismatched confirmation does not change it. Do not downgrade after migration (v1.0.241 cannot read v2 envelopes). Export a backup before upgrading if rollback is needed.
- AES-256-GCM; scrypt (N=65536,r=8,p=1) derives local key from PIN and random 256-bit secret sealed via Electron safeStorage (Windows DPAPI; secure platform key store elsewhere). No plaintext fallback; fail closed when secure storage is unavailable, including Linux basic_text backend. Same Windows user profile is required. This is protection against copied encrypted files, not a guarantee against malicious code already running as the OS user.
- After three incorrect authenticated attempts, cooldown starts at 5 seconds, doubles up to 5 minutes, persists in OS-sealed sidecar across restarts. This is application throttling, not a tamper-proof hardware rate limiter. Correct authentication resets it.
- Change PIN requires current PIN and confirmation. Local file schema v2; existing owner identity and storage path retained. Portable exports intentionally use a distinct strong passphrase of at least 12 characters and the previous portable envelope format; existing exports remain importable. Export contains own entries only; existing WSET-managed credentials stay in their original stores. No PIN recovery; portable backup with its separate passphrase is the recovery route.

## Distribution
1. Build/install WSET 1.0.242 via normal production workflow.
2. Import Password Vault 1.0.1 ZIP into License & Product Manager; release with minimum WSET version 1.0.242. Keep existing password-vault ID, module.password-vault.configure right and current assignments. No program manifest reimport required (unchanged bytes).
3. Sync license; module installed via existing server-signed distribution. Module is declarative; runtime lives in WSET. Internal publisher signature uses a new signing key because the previous private key is unavailable. Existing signed distribution authorizes the exact archive and its publisher; production server must sign this release with its existing distribution key. No private key included.

## Validation
55 passed, 0 failed, 2 skipped in 57 selected Node tests; two optional external license-source tests not run. Browser test with actual WSET markup/CSS and simulated preload API passed, including PIN setup, PIN change, legacy migration, masking and lock. Mock OS key store used for automated core tests. Native Windows/Electron DPAPI, real installed application, production license delivery and an independent security audit remain unverified. No claims of full regression or security certification.
