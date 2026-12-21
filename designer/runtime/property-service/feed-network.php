<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/feed-parser.php';
function feedUrl(mixed $url): string {
    $url=inputText($url,4096,'feedadresse');$u=parse_url($url);$host=$u['host']??'';
    if(!$u||($u['scheme']??'')!=='https'||isset($u['user'])||isset($u['pass'])||isset($u['fragment'])||isset($u['port'])&&$u['port']!==443||!preg_match('/\A(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}\z/iD',$host)||preg_match('/\.(?:local|localhost|internal|invalid|test|onion)\z/iD',$host)||preg_match('/[\\\\\s]/',$url))throw new Failure('FEED_URL','Bruk offentlig HTTPS-feed på port 443, uten brukernavn eller fragment.',422);
    return $url;
}
function publicIp(string $ip): bool {
    if(!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_GLOBAL_RANGE))return false;
    if(str_contains($ip,':'))return preg_match('/\A[23][0-9a-f]{3}:/iD',$ip)===1&&!preg_match('/\A(?:2001:0:|2001:db8:|2002:)/iD',$ip);
    $first=(int)explode('.',$ip)[0];return $first>0&&$first<224;
}
/** Resolve all addresses; reject mixed private/public results before any connection. */
function feedAddresses(string $host): array {
    $records=@dns_get_record($host,DNS_A|DNS_AAAA);$ips=[];
    if(!is_array($records))throw new Failure('FEED_DNS','DNS-oppslag feilet.',503,true);
    foreach($records as $r){$ip=$r['ip']??$r['ipv6']??null;if($ip!==null){if(!publicIp($ip))throw new Failure('FEED_NETWORK','Feedadressen peker mot et ikke-offentlig nettverk.',422);$ips[]=$ip;}}
    if(!$ips)throw new Failure('FEED_DNS','Ingen offentlig IP funnet.',503,true);
    return array_values(array_unique($ips));
}
function feedTransportRetryable(int $errno,int $status): bool {
    // Numeric libcurl error codes: transient resolve/connect/timeout/partial/receive/send only.
    return in_array($errno,[5,6,7,18,28,52,55,56],true)||($errno===0&&in_array($status,[408,429,500,502,503,504],true));
}
function downloadFeed(string $url,string $path): array {
    $url=feedUrl($url);$host=parse_url($url,PHP_URL_HOST);$deadline=microtime(true)+180;$ips=[];$last=null;
    if(file_exists($path)||is_link($path))throw new Failure('STAGING_FILE','Uventet stagingfil.');
    for($attempt=0;$attempt<3;$attempt++){
        if($attempt>0){if(microtime(true)+$attempt>=$deadline)break;sleep($attempt);}
        try{
            if(!$ips)$ips=feedAddresses($host);
            $ip=$ips[$attempt%count($ips)];$remaining=(int)floor($deadline-microtime(true));if($remaining<1)break;
            return downloadFeedAddress($url,$host,$ip,$path,$remaining);
        }catch(Failure $e){$last=$e;if(!$e->retryable)throw $e;}
    }
    throw $last??new Failure('FEED_HTTP','Tidsgrense for innhenting overskredet.',503,true);
}
function downloadFeedAddress(string $url,string $host,string $ip,string $path,int $timeout): array {
    $pin=str_contains($ip,':')?'['.$ip.']':$ip;
    $f=fopen($path,'xb');if(!$f)throw new Failure('STAGING_FILE','Kan ikke opprette midlertidig feedfil.');chmod($path,0600);$n=0;$over=false;$complete=false;$ch=null;
    try{$ch=curl_init($url);if($ch===false)throw new Failure('FEED_HTTP','Kan ikke initialisere HTTPS.');curl_setopt_array($ch,[CURLOPT_FOLLOWLOCATION=>false,(defined('CURLOPT_PROTOCOLS_STR')?CURLOPT_PROTOCOLS_STR:CURLOPT_PROTOCOLS)=>(defined('CURLOPT_PROTOCOLS_STR')?'https':CURLPROTO_HTTPS),CURLOPT_PROXY=>'',CURLOPT_RESOLVE=>[$host.':443:'.$pin],CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_CONNECTTIMEOUT=>min(15,$timeout),CURLOPT_TIMEOUT=>$timeout,CURLOPT_LOW_SPEED_LIMIT=>128,CURLOPT_LOW_SPEED_TIME=>30,CURLOPT_HTTPHEADER=>['Accept: application/xml, text/xml, */*','Accept-Encoding: identity'],CURLOPT_USERAGENT=>'WSET-Property-Service/0.2.0',CURLOPT_WRITEFUNCTION=>function($ch,$chunk)use($f,&$n,&$over){$n+=strlen($chunk);if($n>FEED_MAX_BYTES){$over=true;return 0;}return fwrite($f,$chunk)?:0;}]);
        $ok=curl_exec($ch);$errno=curl_errno($ch);$status=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);$actual=(string)curl_getinfo($ch,CURLINFO_PRIMARY_IP);
        if($over)throw new Failure('XML_SIZE','Feed overskrider transportgrensen.',422);
        if($actual!==''&&inet_pton($actual)!==inet_pton($ip))throw new Failure('FEED_NETWORK','Tilkoblet IP avviker fra validert adresse.',422);
        if($ok===false||$status!==200||$actual===''||$n===0)throw new Failure('FEED_HTTP','Innhenting feilet (HTTP '.$status.', cURL '.$errno.'). Omdirigering må erstattes med endelig HTTPS-adresse.',503,feedTransportRetryable($errno,$status));
        if(!fflush($f))throw new Failure('STAGING_FILE','Kunne ikke fullføre feedfil.');$complete=true;return ['bytes'=>$n,'http_status'=>$status];
    }finally{fclose($f);unset($ch);if(!$complete&&is_file($path)&&!is_link($path))unlink($path);}
}
