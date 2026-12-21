# WSET v1.0.236 – Independent Property Register & Automatic Initialization

Base: WSET v1.0.235 BUILD FIX. No changes to the website template, licensing manifest, supplier identities or approved UI layout.

- Existing verified SFTP register recovery remains usable if the publication ownership manifest is absent. A present, conflicting legacy manifest still requires explicit reconnection. A register without a prior binding may be explicitly approved via existing Connect or Install/repair actions; the approval is local and pinned to profile ID, host, port, login, fingerprint, canonical account and webroot.
- Install/repair creates only missing private register directories (including storage/property for manifest-independent initialization), not PHP, XML content or website ownership manifests. It can also approve an already complete empty register. No existing files are removed or replaced. Separate website publication ownership checks remain unchanged.
- Empty New and Existing directories return an empty catalogue. First local approval creates a managed XML file, and the property-only SFTP transaction can publish the first XML without the website manifest. In server mode MAL-12's existing PHP approval creates the XML; that live PHP path is not executed in this environment. Feed retrieval itself does not approve/publish new properties.
- Existing stale working-copy and server mirror safeguards are intentionally unchanged. If previously approved local copies remain after a manual server deletion, conflicts must be reconciled rather than silently deleted or republished.

## Operator workflow
1. Install WSET v1.0.236 and open the existing project.
2. Connect the existing verified SFTP profile. Under Innstillinger > XML & eiendomsfeeder choose Installer / reparer if directories are absent or register approval is needed. Confirm the server target. Choose Kontroller tilkobling; a blank register is valid.
3. Fetch the RedSP import queue and approve the first property. Server mode requires the existing compatible PHP runtime, authenticated HTTPS admin endpoint and configured feed; local mode creates local XML and needs property-only transfer. Do not republish the entire website solely to recreate the manifest.

## Verification
See qa-logs/v1.0.236/regression.tap. Simulated filesystem-backed SFTP, local XML approval for all three formats, and builder source inventory/configuration verified. Actual Windows installer, live hosting, PHP DOM/XMLReader and cron execution not verified. Four cross-product tests skipped because companion source trees are absent in this release test context.
