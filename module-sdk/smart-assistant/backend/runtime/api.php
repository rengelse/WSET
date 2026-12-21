<?php
declare(strict_types=1);
// Public bridge is deliberately tiny. All application code and data are OUTSIDE the webroot.
$private = dirname(__DIR__, 3) . '/app/assistant';
if (!is_file($private . '/entry-api.php')) {
    header('Content-Type: application/json; charset=utf-8');
    http_response_code(503); echo '{"error":"Assistant not deployed"}'; exit;
}
// Explicitly bind to the public document root used by this request.
$GLOBALS['WSET_ASSISTANT_WEB_ROOT'] = dirname(__DIR__, 2);
require $private . '/entry-api.php';
