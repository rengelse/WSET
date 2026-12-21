# WSET entity media storage v1

## Private local project storage

```text
project/
  media/
    properties/<wset-UUID>/
      images/
      floorplans/
      documents/
      videos/
      thumbnails/
    furniture/<package-id>/
      images/
        originals/             # where entity-owned original images are imported
      products/<room-id>/      # room-specific product images
      floorplans/
      documents/
      videos/
      thumbnails/
```

For compatibility WSET still maintains optimized published derivatives under `public/assets/` and may retain the older `project/property-draft-images/` source files. This version copies instead of deleting older data. Empty folders are normal.

### Own-property feed publication (private host storage)

```text
02-UTENFOR-WWW.zip
  storage/imports/Existing/wset-egne-boliger.xml
  storage/imports/Existing/images/<wset-UUID>/<photo-id>.webp
```

This is the supported runtime media contract of own-property PHP listings. Their media is not copied into public `/assets/properties/` in v1.0.73. External XML properties are **not** imported into entity folders at all.

### Furniture website publication (public files)

```text
01-WWW.zip
  assets/furniture/<package-id>/images/<filename>.webp
  assets/furniture/<package-id>/products/<room-id>/<filename>.webp
  assets/images/<filename>.webp    # retained when shared or required for legacy uses
```

The host organizes these assets after template/module publication and before generating the finalized ZIP and manifest. The direct publisher consumes the same result.

### Identity and safety

- Property owners are only records in `propertyDrafts.items` with WSET manual UUIDs.
- Furniture owners are only records in `furnitureCatalog.packages` with validated IDs.
- Folder names are permanent IDs; changing a title or reference never renames folders.
- All writes validate project-relative paths and avoid trusting unvalidated input paths.
- Owners that cannot be determined do not trigger moves.
- Legacy media and server-side old paths are preserved until a separately approved and verified cleanup.
