<?php
declare(strict_types=1);
namespace WSET;
/** Server-owned lookup, independent of an adapter's proposed turn fields. Never use client input as inventory. */
interface CatalogueEvidenceSource {
    public function catalogueRecord(string $id,string $locale):?array;
}
