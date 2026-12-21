# WSET v1.0.102 – Furniture Media Management

Base: WSET v1.0.101. Changes are confined to the furniture package editor and the renderer's bindings to existing media services.

## Bilder
- Displays only the package's cover and gallery, with visual previews and filename labels.
- Shared WSET visual media picker for selecting existing images, with no new storage or media provider.
- Multiple image import from PC via existing `mediaBatch({entity:{kind:'furniture',id}})` for saved packages; imported images are attached to the draft. Save a new package first to enable direct entity import. Existing media can be selected before saving.
- First added image becomes the cover if none exists. Promoting a gallery image swaps the previous cover into its position. Removing the cover promotes the first gallery image, if present. Replacing the cover with an external library image replaces the previous cover link, not its file.
- Drag handle and accessible arrow controls reorder gallery images. Removing an image only removes its package reference; source files remain in the library.
- Existing gallery cap of 80 gallery entries, plus cover, is retained. Imports above capacity remain in the library, with a warning. Partial import errors are shown.
- Gallery and cover remain separate existing fields (`media.cover`, `media.gallery`); no schema changes. Unsaved selections remain in the editor if saving fails.
- The package summary, count and cover update on changes. Existing product image picker remains unchanged.

## Verification
- All 720 Node tests: 561 passed, 0 failed, 159 skipped.
- Chromium: new media workflow test, prior v1.0.100 editor test and v1.0.101 product test passed. New test uses actual renderer, shared picker and catalog core, and the existing app binding with simulated IPC, imported images and file transport. Checked 1500, 1200 and 1040 px widths.
- Actual Windows/Electron file chooser, physical image processing and disk writes not exercised in the new browser test.
- Backend, physical media storage implementation, website generation, import/export engines, publication, template and module code remain unchanged. Only scoped furniture CSS and renderer bindings were changed, plus version, documentation and test.
