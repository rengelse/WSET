<?php
declare(strict_types=1);
namespace WSET;
/** Optional domain context transition when the common website engine handles a turn. */
interface WebsiteTurnAwareAdapter {public function afterWebsiteTurn(array $context):array;}
