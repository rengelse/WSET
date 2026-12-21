<?php
declare(strict_types=1);
require_once dirname(__DIR__,3).'/app/analytics/bootstrap.php';
use Wset\Analytics\Store;
use function Wset\Analytics\{respond,loadConfig,requireHttps,authorize,range,reject};
respond(static function(){requireHttps($_SERVER);if(($_SERVER['REQUEST_METHOD']??'')!=='GET')reject(405,'method_not_allowed');$c=loadConfig();authorize($c,$_SERVER['HTTP_AUTHORIZATION']??'');if(!is_string($_GET['from']??null)||!is_string($_GET['to']??null)||array_diff(array_keys($_GET),['from','to','scope']))reject(400,'invalid_range');[$from,$to]=range($_GET['from'],$_GET['to']);$scope=$_GET['scope']??'traffic';if(!is_string($scope)||!in_array($scope,['traffic','real_estate','smart_assistant','conversion'],true))reject(400,'invalid_scope');return Store::connect($c)->report($from,$to,$scope);});
