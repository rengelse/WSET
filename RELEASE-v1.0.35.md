# WSET v1.0.35 – Universal Visual Media Picker

## Changes
- Replaced editor image and video filename dropdowns with one project-scoped visual media picker.
- Added searchable, category-filtered and sortable media cards, current selection highlighting, pagination (24 items per page), and a larger selected-media preview.
- Reused the existing project catalogue and video thumbnail service/cache. Video cards show real frames and duration; only the selected video has a playback control.
- Integrated section images, slideshow images, background videos, service/project images, before/after images, employee portraits, gallery additions and replacement, logos, favicon and Smart Assistant avatar fields.
- Added import directly from the picker using existing media IPC. Import places the file in the library; explicit confirmation assigns it to the field. Cancelling does not assign the file, but an already completed import remains in the library.
- Existing media commands, history, project isolation and renderer capabilities remain authoritative. Background video selection changes the video reference, not the separately configured display mode.
- Kept original media, project schema, module packages and publication engine unchanged. The existing multi-reference replacement dialog remains in the Media workspace for bulk replacement.

## Verification
- 410 passed, 0 failed, 16 skipped of 426 existing Node regression tests (ten actual template ZIPs, Smart Assistant and Translation Engine runtime provided).
- New optional Chromium test (`tests/visual-media-picker-v1-browser.py`) passed against actual Dynamic Real Estate assets, with real core commands and actual MP4/WebM decoding. Covered image selection/cancellation, slideshow, video thumbnails/filter/player, four viewport widths, simulated import selection, clear/undo, gallery addition and logo picker opening. Asset transport and Electron IPC simulated; no Windows installer or native file dialog/Sharp import acceptance performed.
- Screenshots use real template images and example hero WebM plus two synthetic decoder fixtures, not production customer media.
- Node 22.16.0 is below the declared minimum; 16 existing skips remain. Existing legacy optional browser harnesses targeting the former replacement UI may require updated assertions. Actual Windows/Electron and end-to-end video transport acceptance remain outstanding.
