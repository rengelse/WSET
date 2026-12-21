"""Real PHP endpoint and validation; HTTPS and SMTP transport simulated, record spy replaces PDO."""
from pathlib import Path
import tempfile,zipfile,subprocess,time,http.client,json,os,socket,re
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as td:
 p=Path(td)
 def put(rel,content):
  f=p/rel;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(content if isinstance(content,bytes) else content.encode())
 with zipfile.ZipFile(os.environ['WSET_TEST_CONVERSION_ANALYTICS_ZIP']) as z:
  for n in z.namelist():
   if '/website/private/' in n:put(n.split('/website/private/')[1],z.read(n))
 with zipfile.ZipFile(os.environ['WSET_TEST_NORDIC_ZIP']) as z:
  source=z.read('server/contact/contact.php');put('app/contact/contact-lib.php',z.read('server/contact/contact-lib.php'))
  code="import {patchConversionContact} from './designer/core/analytics-conversion-adapter.mjs';import {readFileSync} from 'node:fs';process.stdout.write(patchConversionContact(readFileSync(0,'utf8'),['8bac55240bac0f6b8cf7acefae460c2efbdd8afe2294ba53b7a742aec24bc18b']))"
  put('www/api/contact.php',subprocess.check_output(['node','--input-type=module','-e',code],cwd=root,input=source))
 for name,export in [('app/analytics/host-conversion.php','conversionHost'),('www/api/analytics/conversion-consent.php','conversionEndpoint')]:
  put(name,subprocess.check_output(['node','--input-type=module','-e',f"import {{{export}}} from './designer/core/analytics-conversion-adapter.mjs';process.stdout.write({export})"],cwd=root))
 put('storage/analytics/config.php','<?php return ["siteId"=>"site","origin"=>"https://example.com","enabled"=>true,"conversionEnabled"=>true,"assistantEnabled"=>true,"realEstateEnabled"=>true,"backend"=>"sqlite","readKeyHash"=>"'+('a'*64)+'","eventsPerMinute"=>600,"retentionDays"=>365,"pages"=>["contact","home"]];')
 # Spy only at the private storage boundary: real module validation, no PDO driver available.
 f=p/'app/analytics/conversion.php';s=f.read_text();needle='try{$event=conversionSubmission($cfg,$consent,$submission);return $event!==[]&&Store::connect($cfg,$directory)->record($event,utcNow());}';assert needle in s
 f.write_text(s.replace(needle,'try{$event=conversionSubmission($cfg,$consent,$submission);if($event===[])return false;file_put_contents(dirname(__DIR__,2)."/events.jsonl",json_encode($event)."\\n",FILE_APPEND);return true;}'))
 put('vendor/autoload.php','''<?php namespace PHPMailer\\PHPMailer; #[\\AllowDynamicProperties] class PHPMailer {const ENCRYPTION_SMTPS='smtps',ENCRYPTION_STARTTLS='starttls';function __construct($e){}function __call($n,$a){}function send(){if(($_SERVER['HTTP_X_TEST_MAIL']??'')==='fail')throw new \\RuntimeException('fixture');return ($_SERVER['HTTP_X_TEST_MAIL']??'')!=='false';}}''')
 put('cbpm-contact-config.php','<?php return ["host"=>"example.invalid","port"=>587,"username"=>"fixture","password"=>"fixture","from"=>"from@example.invalid","to"=>"to@example.invalid"];')
 put('www/guard.php','<?php require dirname(__DIR__)."/app/analytics/host-conversion.php"; echo json_encode(waConversionAllowed(\\Wset\\Analytics\\loadConfig()));')
 put('www/actions.php','''<?php require dirname(__DIR__)."/app/analytics/host-conversion.php"; $r=[];waConversionAssistantActions($r,[['id'=>'123','url'=>'/no/eiendommer/bolig.php?id=123'],['id'=>'456','url'=>'/no/eiendommer/bolig.php?id=456']],($_GET['mode']??'')==='compare'?'catalogue.compare':'catalogue.recommend',['123','456','999']);echo json_encode($r);''')
 put('router.php','<?php $_SERVER["HTTPS"]="on"; $f=__DIR__."/www".parse_url($_SERVER["REQUEST_URI"],PHP_URL_PATH); if(is_file($f)) require $f; else http_response_code(404);')
 with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 with open(p/'server.log','w') as log:
  server=subprocess.Popen(['php','-d',f'sys_temp_dir={p}','-S',f'127.0.0.1:{port}','-t',str(p/'www'),str(p/'router.php')],stdout=log,stderr=log)
  try:
   time.sleep(.3);marker='';proof=''
   def req(path,method='GET',data=None,origin='https://example.com',header='1',mail='ok'):
    h={'Host':'example.com','Origin':origin,'Sec-Fetch-Site':'same-origin','User-Agent':'Mozilla/5.0','Cookie':'; '.join(x for x in (marker,proof) if x),'X-WSET-Analytics-Consent':header,'X-WSET-Analytics-Page':'home','X-Test-Mail':mail}
    if data is not None:h['Content-Type']='application/json'
    c=http.client.HTTPConnection('127.0.0.1',port,timeout=3);c.request(method,path,json.dumps(data) if data is not None else None,h);r=c.getresponse();out=(r.status,r.read(),r.getheader('Set-Cookie'));c.close();return out
   ep='/api/analytics/conversion-consent.php';marker='__Host-wset-wa-conversion=yes'
   assert req('/guard.php')[1]==b'false';print('PASS unsigned browser marker is not consent proof')
   assert req(ep,'POST',{'allow':True},origin='https://other.example')[0]==403 and req(ep,'POST',{'allow':True},header='')[0]==403;print('PASS cross-origin and missing CSRF request header rejected')
   status,body,cookie=req(ep,'POST',{'allow':True});assert status==200 and cookie and all(x in cookie.lower() for x in ['httponly','secure','samesite=strict']),(status,body,cookie);proof=cookie.split(';')[0];assert req('/guard.php')[1]==b'true';print('PASS signed HttpOnly consent proof')
   actions=json.loads(req('/actions.php')[1])['wset_analytics_conversion'];assert len(actions['recommendations'])==2 and not actions['comparisons'];compare=json.loads(req('/actions.php?mode=compare')[1])['wset_analytics_conversion'];assert len(compare['comparisons'])==2 and not compare['recommendations'];print('PASS actual PHP recommendation and comparison token signing, unknown ID omitted')
   payload={'name':'Test User','email':'test@example.invalid','phone':'','service':'fixture','message':'Example test message','consent':True,'locale':'no'}
   endpoint='/api/contact.php';assert req(endpoint,'POST',payload)[0]==200;events=(p/'events.jsonl').read_text().splitlines();assert len(events)==1 and 'contact_submission' in events[0] and 'test@example' not in events[0];print('PASS actual contact endpoint after accepted SMTP fixture; no form contents')
   assert req(endpoint,'POST',payload,mail='fail')[0]==502;assert req(endpoint,'POST',payload,mail='false')[0]==200;assert req(endpoint,'POST',{**payload,'website':'bot'})[0]==200;assert len((p/'events.jsonl').read_text().splitlines())==1;print('PASS failed, false and spam submissions do not record')
   marker='';assert req('/guard.php')[1]==b'false';assert req(endpoint,'POST',payload)[0]==200;assert len((p/'events.jsonl').read_text().splitlines())==1;print('PASS withdrawal blocks statistics, not contact delivery')
   req(ep,'POST',{'allow':False});print('7/7 checks passed. PHP endpoints real; TLS/SMTP and PDO record sink simulated.')
  finally:server.terminate();server.wait()
