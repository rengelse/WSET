"""Execute actual patched template PHP with authoritative fixture catalogue; no XML/PDO drivers required."""
import tempfile,subprocess,os,zipfile,re,json,base64
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 account=Path(tmp);web=account/'www';runtime=web/'api/property';runtime.mkdir(parents=True);shell=runtime/'shell/no';shell.mkdir(parents=True)
 with zipfile.ZipFile(os.environ['WSET_TEST_NORDIC_ZIP']) as z:
  raw=z.read('server/property/runtime/listing.php').decode()
  for name in ['property-map-data.php','media-url.php','property-ui-locales.php']:
   (runtime/name).write_bytes(z.read('server/property/runtime/'+name))
 patched=subprocess.check_output(['node','--input-type=module','-e',"import {patchEstateRenderer} from './designer/core/analytics-publication.mjs';import fs from 'node:fs';process.stdout.write(patchEstateRenderer(fs.readFileSync(0,'utf8')))"],cwd=root,input=raw,text=True)
 (runtime/'listing.php').write_text(patched)
 with zipfile.ZipFile(os.environ['WSET_TEST_ESTATE_ANALYTICS_ZIP']) as z:
  prefix='modules/website-analytics/website/private/'
  for name in z.namelist():
   if name.startswith(prefix) and not name.endswith('/'):
    out=account/name[len(prefix):];out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(z.read(name))
 # config and shell fixture; actual renderer and analytics helpers are unchanged.
 config=account/'storage/analytics';config.mkdir(parents=True)
 (config/'config.php').write_text("<?php return ['siteId'=>'test','origin'=>'https://example.com','enabled'=>true,'realEstateEnabled'=>true,'backend'=>'sqlite','readKeyHash'=>'"+'a'*64+"','pages'=>['estate-catalogue','estate-detail'],'eventsPerMinute'=>600,'retentionDays'=>365];")
 (runtime/'public-config.php').write_text("<?php $m=['enabled'=>true,'showInNavigation'=>true,'labels'=>['no'=>'Boliger'],'defaultLabels'=>['en'=>'Property'],'slug'=>'eiendommer'];return ['modules'=>['all'=>$m,'properties'=>$m,'developments'=>$m],'languages'=>['no'=>true],'defaultLanguage'=>'no'];")
 (shell/'all-open.php').write_text('<html lang="no"><head><title><?=cbpmEscape($pageTitle)?></title></head><body>');(shell/'all-close.php').write_text('</body></html>')
 (runtime/'json-catalogue.php').write_text('''<?php
function cbpmReadPublishedProperties():array{if(isset($_GET['fixture_error']))throw new RuntimeException('fixture');return [['id'=>123,'publication_status'=>'published','offer_type'=>'sale','new_build'=>0,'property_type'=>'Villa','province'=>'Alicante','city'=>'Altea','reference'=>'REF-123','price'=>400000,'currency'=>'EUR','beds'=>3,'baths'=>2,'built_area'=>150,'plot_area'=>500,'updated_at'=>'2026-01-01','has_pool'=>1,'display_title'=>'Villa','display_type'=>'Villa','display_description'=>'Description','display_features'=>[],'images'=>[],'features'=>[],'cover_source_url'=>null,'cover_local_path'=>null]];}
function cbpmDisplayProperty($r,$l,$f){return $r;}
function cbpmPropertyContainsFeature($r,$v){return false;}
''')
 runner=account/'runner.php';runner.write_text("<?php define('CBPM_MODULE','all');define('CBPM_LOCALE','no');define('CBPM_VIEW',$argv[1]);parse_str($argv[2],$_GET);$_SERVER['SCRIPT_NAME']='/no/eiendommer/index.php';require __DIR__.'/www/api/property/listing.php';")
 def render(view,q):
  p=subprocess.run(['php',str(runner),view,q],capture_output=True,text=True,check=True)
  # Fixture may not include optional renderer fields. Reject fatal errors and PHP syntax problems.
  assert 'Fatal error' not in p.stderr,p.stderr
  match=re.search(r'name="wset-analytics-real-estate" content="([A-Za-z0-9_-]+)\.([a-f0-9]{64})"',p.stdout)
  if not match:return None,p.stdout
  raw=match.group(1);return json.loads(base64.urlsafe_b64decode(raw+'='*(-len(raw)%4))),p.stdout
 x,html=render('detail','id=123');assert x and x['metric']=='property_view' and x['dims']['property']=='123',x;assert html.index('wset-analytics-real-estate')<html.index('</head>');print('PASS: actual PHP detail render signs stable property ID')
 x,_=render('catalogue','wset_search=1&city=Altea&max=500000');assert x and x['metric']=='property_search' and x['dims']['result']=='nonzero',x;print('PASS: actual PHP result render signs executed search')
 x,_=render('catalogue','wset_search=1&city=Altea&min=800000');assert x and x['dims']['result']=='zero',x;print('PASS: actual PHP zero-result search distinguished from catalogue error')
 for view,q in [('catalogue',''),('catalogue','sort=price_asc'),('catalogue','wset_search=1&page=2'),('catalogue','wset_search=1&favs=123'),('catalogue','wset_search=1&fixture_error=1'),('detail','id=999')]:assert render(view,q)[0] is None,(view,q)
 print('PASS: initial load, sorting, pagination, favourites, catalogue error and missing property excluded')
 (config/'config.php').write_text((config/'config.php').read_text().replace("'realEstateEnabled'=>true","'realEstateEnabled'=>false"));assert render('detail','id=123')[0] is None;print('PASS: disabled server estate collection produces no signed context')
