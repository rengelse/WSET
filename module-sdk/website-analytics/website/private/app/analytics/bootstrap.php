<?php
declare(strict_types=1);
namespace Wset\Analytics;
require_once __DIR__.'/assistant.php';
require_once __DIR__.'/conversion.php';
function loadConfig(): array {
    $directory=dirname(__DIR__,2).'/storage/analytics';
    if(!is_dir($directory)) reject(503,'not_configured');
    $file=privateStorageDirectory($directory).'/config.php';
    if(!safeStorageFile($file)) reject(503,'not_configured');
    $c=require $file; if(!is_array($c)) reject(503,'configuration_invalid'); return config($c);
}
function respond(callable $fn): never {
    ini_set('display_errors','0'); header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
    try { $data=$fn(); echo json_encode($data,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES); }
    catch(ApiError $e){http_response_code($e->status);echo json_encode(['error'=>$e->getMessage()]);}
    catch(\Throwable $e){http_response_code(503);error_log('Website Analytics: operation failed ('.get_class($e).')');echo '{"error":"unavailable"}';} exit;
}
function requireHttps(array $server): void { if(!in_array(strtolower((string)($server['HTTPS']??'')),['on','1'],true)) reject(403,'https_required'); }
