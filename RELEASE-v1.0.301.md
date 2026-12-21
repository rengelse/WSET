# WSET v1.0.301 — Residual Legacy Purge & Regression Recovery

Test candidate based on v1.0.300. Physically removes 15 modules from the program and its package manifest; preserves them only in a historical test-reference tree. Removes local XML/old image preview handling, local archived property media reads, the old marking runtime patch, and old property FTP controls. Property New/Existing uses the native queue. No customer files are deleted. No external server, database, MAL-12, Furniture or Rentals architecture changes. See recovery/V301/acceptance-matrix.md and test evidence.

Install FULL in a new program directory (not the project directory), or apply UPDATE only to exact v1.0.300 with explicit deletion instructions. Candidate is not approved for production.
