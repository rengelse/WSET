<?php
declare(strict_types=1);
// Routes: existing-webroot/api/assistant/api.php -> private-account/app/assistant/entry-api.php.
putenv('WSET_ASSISTANT_REQUIRE_LIVE=1');
putenv('WSET_ASSISTANT_CONFIG='.dirname(__DIR__,3).'/config/wset-assistant.json');
require dirname(__DIR__,3).'/app/assistant/entry-api.php';
