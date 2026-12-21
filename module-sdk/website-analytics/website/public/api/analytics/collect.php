<?php
declare(strict_types=1);
require_once dirname(__DIR__,3).'/app/analytics/bootstrap.php';
use Wset\Analytics\Store;
use function Wset\Analytics\{respond,loadConfig,requireHttps,checkCollect,event,utcNow};
respond(static function(){requireHttps($_SERVER);$c=loadConfig();checkCollect($c,$_SERVER);$body=file_get_contents('php://input',false,null,0,2049);$e=event($c,$body===false?'':$body,$_SERVER['HTTP_USER_AGENT']??'');return ['accepted'=>$e?Store::connect($c)->record($e,utcNow()):false];});
