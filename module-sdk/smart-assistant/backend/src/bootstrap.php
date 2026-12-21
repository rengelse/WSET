<?php
declare(strict_types=1);
spl_autoload_register(static function(string $name):void {
  $prefix='WSET\\';if (!str_starts_with($name,$prefix)) return;
  $file=__DIR__.'/'.substr($name,strlen($prefix)).'.php';if (is_file($file)) require $file;
});

require_once __DIR__.'/Compat.php';
