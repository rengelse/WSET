"""Exercise the actual MAL-12 PHP renderer, using a fixture catalogue in place of XML/PDO drivers."""
import tempfile,subprocess,os,zipfile,re,json,base64
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 account=Path(tmp);web=account/'www';runtime=web/'api/property';runtime.mkdir(parents=True);shell=runtime/'shell/no';shell.mkdir(parents=True)
 with zipfile.ZipFile(os.environ['WSET_TEST_MAL12_ZIP']) as z:
  raw=z.read('server/property/runtime/listing.php').decode()
  for name in ['property-map-data.php','media-url.php','property-ui-locales.php','property-localization.php']:
   (runtime/name).write_bytes(z.read('server/property/runtime/'+name))
 patched=subprocess.check_output(['node','--input-type=module','-e',"import {patchEstateRenderer} from './designer/core/analytics-publication.mjs';import fs from 'node:fs';process.stdout.write(patchEstateRenderer(fs.readFileSync(0,'utf8')))"],cwd=root,input=raw,text=True)
 (runtime/'listing.php').write_text(patched)
 with zipfile.ZipFile(os.environ['WSET_TEST_ANALYTICS_153_ZIP']) as z:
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
function cbpmReadPublishedProperties():array{if(isset($_GET['fixture_error']))throw new RuntimeException('fixture');return [['id'=>233552364957117,'publication_status'=>'published','offer_type'=>'sale','new_build'=>0,'property_type'=>'Villa','province'=>'Alicante','city'=>'Altea','reference'=>'N8638','price'=>400000,'currency'=>'EUR','beds'=>3,'baths'=>2,'built_area'=>150,'plot_area'=>500,'updated_at'=>'2026-01-01','has_pool'=>1,'display_title'=>'Villa','display_type'=>'Villa','display_description'=>'Description','display_features'=>[],'images'=>[['kind'=>'photo','source_url'=>'https://images.example.com/a.jpg','license_status'=>'approved']],'features'=>[],'cover_source_url'=>null,'cover_local_path'=>null]];}

function cbpmDisplayProperty($r,$l,$f){return $r;}
function cbpmPropertyTypeLabel($v,$l){return $v;}
function cbpmPropertyContainsFeature($r,$v){return false;}
''')
 runner=account/'runner.php';runner.write_text("<?php define('CBPM_MODULE','all');define('CBPM_LOCALE','no');define('CBPM_VIEW',$argv[1]);parse_str($argv[2],$_GET);$_SERVER['SCRIPT_NAME']='/no/eiendommer/index.php';require __DIR__.'/www/api/property/listing.php';")
 def render(view,q):
  p=subprocess.run(['php',str(runner),view,q],capture_output=True,text=True);assert p.returncode==0,p.stderr
  # Fixture may not include optional renderer fields. Reject fatal errors and PHP syntax problems.
  assert 'Fatal error' not in p.stderr,p.stderr
  match=re.search(r'name="wset-analytics-real-estate" content="([A-Za-z0-9_-]+)\.([a-f0-9]{64})"',p.stdout)
  if not match:return None,p.stdout
  raw=match.group(1);return json.loads(base64.urlsafe_b64decode(raw+'='*(-len(raw)%4))),p.stdout
 for requested,found in [('233552364957117',True),('999',False)]:
  context,html=render('detail','id='+requested)
  code="import fs from 'node:fs';import {parsePublicPropertyDetail} from './designer/core/analytics-property-resolution.mjs';console.log(JSON.stringify(parsePublicPropertyDetail(fs.readFileSync(0,'utf8'),process.argv[1],'https://example.com')))"
  result=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,requested],cwd=root,input=html,text=True))
  if found:
   assert context and context['dims']['property']==requested,context
   assert result and result['reference']=='N8638' and result['property_type']=='Villa' and result['city']=='Altea' and result['price']==400000 and result['currency']=='EUR',result
   assert result['images'][0]['source_url']=='https://images.example.com/a.jpg',result
  else: assert result is None and context is None,(result,context)
 for query,expected in [('villa','villa'),('n%C3%A6r+strand','nær strand'),('John+Doe',None),('someone%40example.com',None)]:
  context,html=render('catalogue','wset_search=1&q='+query)
  assert context and context['metric']=='property_search',context
  assert context.get('ext',{}).get('searchKeyword')==expected,context
 print('PASS: actual Analytics-patched MAL-12 PHP detail, signed report identity, exact reference and public metadata; missing ID not resolved. Catalogue fixture, not live production XML.')
