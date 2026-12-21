# XML Field & Database Mapping Audit – v0.4.3
Status: delvis. Kun nybygg i tilgjengelig leverandørmateriale. Ingen Mediaelx/Used- eller separat HabiHub-feed er verifisert.

| Profil | Boliger | New | Distinkte bladfelt |
|---|---:|---:|---:|
| kyero-3 | 16 | 16 | 37 |
| redsp-3 | 16 | 16 | 60 |
| redsp-4 | 15 | 15 | 124 |

## Datamodell
- `ps_properties`: referanse, kategori, pris, valuta, status, synlighet, revisjon.
- `fields_json.listing`: normalisert type, sted, provins, land, soverom, bad og areal, øvrige projiserte fakta.
- `source_data`: privat struktur for leverandørfelter (ikke byte-identisk XML); beholdes også når ikke mappet.
- `descriptions`, `title`, `media`, `structured_features`, `views`, `categories`: eksisterende JSON/projeksjoner; se `canonicalItem` og `desktopListingProjection` i publication.php.
- `ps_development_links` og `ps_developments`: prosjektkobling/metadata. Ny tabell `ps_project_media_assets` for prosjektbilder.
- Ingen nye kolonner i selve eiendomstabellen.

## Åpne punkter
Fullstendig UI-/API-/MAL-12-verifisering per felt gjenstår. Restriksjoner og ukjente kildefelt skal ikke fjernes. Used må kartlegges fra faktisk leverandør-XML før datamodellen låses. Privat XML-arkiv er ikke en erstatning for den opprinnelige aktive kategoriens distribuerbare XML med alle overstyringer.

## Observasjon av samtlige bladfelt og attributter
Antall forekomster, ikke antall unike boliger. Forekomst betyr ikke godkjent feltmapping.

| XML-sti | kyero-3 | redsp-3 | redsp-4 |
|---|---:|---:|---:|
| `property/address/address_detail` | 0 | 0 | 15 |
| `property/address/address_number` | 0 | 0 | 15 |
| `property/address/postal_code` | 0 | 0 | 15 |
| `property/address/province` | 0 | 0 | 15 |
| `property/address/town` | 0 | 0 | 15 |
| `property/baths` | 16 | 16 | 15 |
| `property/beds` | 16 | 16 | 15 |
| `property/beds_double` | 0 | 0 | 15 |
| `property/beds_single` | 0 | 0 | 15 |
| `property/category/beach` | 0 | 0 | 15 |
| `property/category/countryside` | 0 | 0 | 15 |
| `property/category/featured` | 0 | 0 | 15 |
| `property/category/golf` | 0 | 0 | 15 |
| `property/category/tourist_property` | 0 | 0 | 15 |
| `property/category/urban` | 0 | 0 | 15 |
| `property/costa` | 0 | 16 | 15 |
| `property/country` | 16 | 16 | 15 |
| `property/currency` | 16 | 16 | 15 |
| `property/date` | 16 | 16 | 15 |
| `property/delivery_date` | 0 | 0 | 15 |
| `property/desc/cs` | 0 | 16 | 15 |
| `property/desc/da` | 16 | 16 | 15 |
| `property/desc/de` | 16 | 16 | 15 |
| `property/desc/en` | 16 | 16 | 15 |
| `property/desc/es` | 16 | 16 | 15 |
| `property/desc/fi` | 16 | 16 | 15 |
| `property/desc/fr` | 16 | 16 | 15 |
| `property/desc/is` | 0 | 16 | 0 |
| `property/desc/lt` | 0 | 16 | 15 |
| `property/desc/nl` | 16 | 16 | 15 |
| `property/desc/no` | 16 | 16 | 15 |
| `property/desc/pl` | 16 | 16 | 15 |
| `property/desc/ru` | 16 | 16 | 15 |
| `property/desc/sv` | 16 | 16 | 15 |
| `property/development_ref` | 0 | 0 | 15 |
| `property/distance_to_beach_m` | 0 | 16 | 0 |
| `property/distances/distance_airport_m` | 0 | 0 | 15 |
| `property/distances/distance_amenities_m` | 0 | 0 | 15 |
| `property/distances/distance_golf_m` | 0 | 0 | 15 |
| `property/distances/distance_to_beach_m` | 0 | 0 | 15 |
| `property/energy_rating/consumption` | 16 | 16 | 15 |
| `property/energy_rating/emissions` | 16 | 16 | 15 |
| `property/extra_features/feature` | 0 | 0 | 15 |
| `property/features/Air_Conditioning` | 0 | 0 | 15 |
| `property/features/Appliances` | 0 | 0 | 15 |
| `property/features/Armored_Door` | 0 | 0 | 15 |
| `property/features/bbq` | 0 | 0 | 15 |
| `property/features/corner` | 0 | 0 | 15 |
| `property/features/coworking` | 0 | 0 | 15 |
| `property/features/domotics` | 0 | 0 | 15 |
| `property/features/electric_blinds` | 0 | 0 | 15 |
| `property/features/feature` | 278 | 278 | 0 |
| `property/features/furnished` | 0 | 0 | 15 |
| `property/features/games_room` | 0 | 0 | 15 |
| `property/features/garden` | 0 | 0 | 15 |
| `property/features/gated` | 0 | 0 | 15 |
| `property/features/gym` | 0 | 0 | 15 |
| `property/features/heating` | 0 | 0 | 15 |
| `property/features/jacuzzi` | 0 | 0 | 15 |
| `property/features/laundry_room` | 0 | 0 | 15 |
| `property/features/lift` | 0 | 0 | 15 |
| `property/features/patio` | 0 | 0 | 15 |
| `property/features/safe_box` | 0 | 0 | 15 |
| `property/features/solarium` | 0 | 0 | 15 |
| `property/features/spa` | 0 | 0 | 15 |
| `property/features/storage` | 0 | 0 | 15 |
| `property/floor` | 0 | 0 | 15 |
| `property/id` | 16 | 16 | 15 |
| `property/images/image/@id` | 410 | 410 | 314 |
| `property/images/image/tags/tag` | 25 | 25 | 17 |
| `property/images/image/url` | 410 | 410 | 314 |
| `property/key_ready` | 0 | 0 | 15 |
| `property/leasehold` | 16 | 16 | 0 |
| `property/location/latitude` | 16 | 16 | 15 |
| `property/location/longitude` | 16 | 16 | 15 |
| `property/location_detail` | 16 | 16 | 0 |
| `property/location_detail_1` | 0 | 0 | 15 |
| `property/location_detail_2` | 0 | 0 | 15 |
| `property/media/videos` | 0 | 0 | 15 |
| `property/media/virtual_tour` | 0 | 0 | 15 |
| `property/months_to_deliver` | 0 | 0 | 15 |
| `property/new_build` | 16 | 16 | 15 |
| `property/number_of_floors` | 0 | 0 | 15 |
| `property/off_plan` | 0 | 0 | 15 |
| `property/orientation` | 0 | 0 | 15 |
| `property/parking/number_of_garage_spaces` | 0 | 0 | 15 |
| `property/parking/number_of_parking_spaces` | 0 | 0 | 15 |
| `property/part_ownership` | 16 | 16 | 0 |
| `property/pool` | 16 | 16 | 0 |
| `property/pools/communal_pool` | 0 | 0 | 15 |
| `property/pools/pool` | 0 | 0 | 15 |
| `property/pools/private_pool` | 0 | 0 | 15 |
| `property/postal_code` | 0 | 16 | 0 |
| `property/price` | 16 | 16 | 15 |
| `property/price_freq` | 16 | 16 | 15 |
| `property/price_to` | 0 | 0 | 15 |
| `property/province` | 16 | 16 | 0 |
| `property/ref` | 16 | 16 | 15 |
| `property/restrictions/international_portals` | 0 | 0 | 15 |
| `property/restrictions/mandatory_contract` | 0 | 0 | 15 |
| `property/restrictions/national_portals` | 0 | 0 | 15 |
| `property/restrictions/only_intl_clients` | 0 | 0 | 15 |
| `property/restrictions/social_networks` | 0 | 0 | 15 |
| `property/restrictions/website` | 0 | 0 | 15 |
| `property/show_house` | 0 | 0 | 15 |
| `property/solarium_area_m2` | 0 | 16 | 0 |
| `property/surface_area/built` | 16 | 16 | 0 |
| `property/surface_area/built_m2` | 0 | 0 | 15 |
| `property/surface_area/garden_m2` | 0 | 0 | 15 |
| `property/surface_area/plot` | 16 | 16 | 0 |
| `property/surface_area/plot_m2` | 0 | 0 | 15 |
| `property/surface_area/solarium_area_m2` | 0 | 0 | 15 |
| `property/surface_area/terrace_m2` | 0 | 0 | 15 |
| `property/surface_area/underground_m2` | 0 | 0 | 15 |
| `property/surface_area/usable_living_area_m2` | 0 | 0 | 15 |
| `property/terrace_m2` | 0 | 16 | 0 |
| `property/title/cs` | 0 | 16 | 15 |
| `property/title/da` | 0 | 16 | 15 |
| `property/title/de` | 0 | 16 | 15 |
| `property/title/en` | 0 | 16 | 15 |
| `property/title/es` | 0 | 16 | 15 |
| `property/title/fi` | 0 | 16 | 15 |
| `property/title/fr` | 0 | 16 | 15 |
| `property/title/is` | 0 | 16 | 0 |
| `property/title/lt` | 0 | 16 | 15 |
| `property/title/nl` | 0 | 16 | 15 |
| `property/title/no` | 0 | 16 | 15 |
| `property/title/pl` | 0 | 16 | 15 |
| `property/title/ru` | 0 | 16 | 15 |
| `property/title/sv` | 0 | 16 | 15 |
| `property/toilets_wc` | 0 | 0 | 15 |
| `property/town` | 16 | 16 | 0 |
| `property/type` | 16 | 16 | 15 |
| `property/usable_living_area_m2` | 0 | 16 | 0 |
| `property/views/garden_views` | 0 | 0 | 15 |
| `property/views/mountain_views` | 0 | 0 | 15 |
| `property/views/open_views` | 0 | 0 | 15 |
| `property/views/pool_views` | 0 | 0 | 15 |
| `property/views/sea_views` | 0 | 0 | 15 |
| `property/views/village_views` | 0 | 0 | 15 |
| `property/year_build` | 0 | 0 | 15 |
