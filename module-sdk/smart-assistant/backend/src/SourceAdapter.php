<?php
declare(strict_types=1);
namespace WSET;
/** Adapter contract: snapshots are a read-only interchange format, not a database schema guess. */
interface SourceAdapter extends WebsiteKnowledgeSource {
  public function properties():array;
}
