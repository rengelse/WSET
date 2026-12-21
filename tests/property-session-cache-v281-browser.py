from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1600,'height':950});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+(ui/'style.css').read_text()+'</style><div class="canvas-head"></div><div class="canvas-foot"></div><div id="preview-outer"></div><div id="pm-workspace" class="pm-workspace"></div>');pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text());pg.evaluate('''async()=>{window.calls=[];window.stamp='one';window.target='a';window.blocked=false;window.offline=false;const api={propertyLocalCatalog:async()=>({records:[],files:[],errors:[],total:0,page:1,pages:1,registerSource:'server',registerTargetKey:target}),propertyUrlQueue:async o=>{calls.push([o.probeOnly?'probe':'view',o.category]);const base={needsWork:true,activeSupplier:true,configuredSupplier:true,cacheStamp:stamp,cacheTarget:target};if(o.probeOnly)return base;if(offline)throw Error('Server utilgjengelig');return {...base,viewSnapshot:true,rows:Array.from({length:35},(_,i)=>({category:o.category,code:o.category,id:String(i),reference:target+'-'+o.category+'-'+i,sha256:'a'.repeat(64),type:'Villa',town:'Alicante',source:o.category,reviewStatus:'new',changeType:'new',bulkAction:'new'})),registerSource:'server',countsKnown:true,queueState:'current',actionsAllowed:!blocked,queueErrors:blocked?['Serveridentitet ikke bekreftet']:[],filters:{sources:[],types:[]},counts:{pending:35}}},propertyUrlSync:async()=>{calls.push(['sync']);}};await window.cbpmPropertyManager.init(api,()=>{},()=>({}),()=>{},{canConfigureFeeds:()=>true});window.cbpmPropertyManager.renderCanvas();}''')
 def views():return pg.evaluate("calls.filter(x=>x[0]==='view').length")
 def ready():pg.wait_for_function("!document.body.innerText.includes('Oppdaterer importkø i bakgrunnen') && document.querySelector('[data-queue-check]:not([disabled])')")
 def nav(mode):pg.locator('[data-property-mode='+mode+']').click()
 nav('queue');ready();assert views()==1
 pg.locator('#queue-query').fill('Villa');pg.locator('[data-queue-search]').click();pg.locator('[data-queue-page=next]').click();pg.locator('[data-queue-check]').first.check();assert '1 valgt' in pg.locator('body').inner_text()
 nav('resale');ready();assert views()==2
 nav('queue');ready();assert views()==2;assert pg.locator('#queue-query').input_value()=='Villa';assert '2 / 2' in pg.locator('body').inner_text();assert pg.locator('[data-queue-check]').first.is_checked()
 pg.evaluate('cbpmPropertyManager.showCanvas(false);cbpmPropertyManager.showCanvas(true)');ready();assert views()==2
 pg.evaluate("stamp='two';blocked=true");nav('resale');pg.get_by_text('Serveridentitet ikke bekreftet',exact=True).wait_for();assert views()==3;assert pg.locator('[data-queue-check]').count()==0
 pg.evaluate('blocked=false');pg.locator('[data-queue-recheck]').click();ready();assert views()==4
 pg.evaluate("stamp='three';offline=true");nav('queue');pg.get_by_text('Server utilgjengelig',exact=True).wait_for();assert pg.locator('[data-queue-check]').count()==0;assert 'a-New-' in pg.locator('body').inner_text()
 pg.evaluate("target='b';stamp='four';offline=false");nav('resale');ready();assert 'b-Existing-' in pg.locator('body').inner_text();assert 'a-Existing-' not in pg.locator('body').inner_text()
 assert pg.evaluate("calls.filter(x=>x[0]==='sync').length")==0;assert not errors,errors
 print('PASS: two independent queues, retained search/page/selection, navigation without reload, blocked reason/recheck, offline read-only and new server target isolation; no supplier sync.');b.close()
