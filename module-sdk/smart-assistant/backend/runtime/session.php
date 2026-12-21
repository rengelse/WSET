<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    http_response_code(405); header('Allow: GET'); echo '{"error":"Method not allowed"}'; exit;
}
$private = dirname(__DIR__, 3) . '/app/assistant';
if (!is_file($private . '/status.php')) {
    http_response_code(503); echo '{"error":"Assistant not deployed"}'; exit;
}
$status = require $private . '/status.php';
if (!is_array($status) || ($status['ready'] ?? false) !== true) {
    http_response_code(503); echo '{"error":"Assistant not active"}'; exit;
}
// Same-origin browser sessions; never expose private assistant settings.
ini_set('session.use_strict_mode','1');
session_set_cookie_params([
    'httponly'=>true, 'secure'=>(!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
    'samesite'=>'Lax', 'path'=>'/'
]);
session_start();
if (!isset($_SESSION['wset_assistant_csrf'])) {
    $_SESSION['wset_assistant_csrf'] = bin2hex(random_bytes(24));
}
echo json_encode(['csrf'=>$_SESSION['wset_assistant_csrf']], JSON_THROW_ON_ERROR);
