from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1660,'height':880});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept())
 pg.set_content('<style>'+ (ui/'style.css').read_text()+'</style><div id="pm-workspace" class="pm-workspace"></div>');pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text());pg.evaluate('''async()=>{window.calls=[];const rows=['New','Existing'].flatMap((category,c)=>Array.from({length:c?3:4},(_,i)=>({code:c?'used':'new',id:category+i,reference:(c?'U':'N')+'-'+i,type:'Apartment',town:'Orihuela',source:c?'Mediaelx':'RedSP',category,price:250000,currency:'EUR',mode:'server',sha256:'a'.repeat(64),reviewStatus:'new',changeType:'new',bulkAction:'new',queueBlocked:false,listing:{beds:2},images:[],fetchedAt:'2026-12-14T00:16:09Z'})));window.wsetPropertyDrafts={init(){},canLeave(){return true},render(){return '<div id="own-drafts">Own draft editor</div>'},open(id){calls.push({draft:id})}};const api={propertyLocalCatalog:async o=>{calls.push({catalog:o.category});return {records:[],files:[],errors:[],total:0,allTotal:0,page:1,pages:1,registerSource:'server'}},propertyUrlSources:async()=>[{code:'new',name:'RedSP',category:'New',enabled:true,acquisitionMode:'manual'},{code:'used',name:'Mediaelx',category:'Existing',enabled:true,acquisitionMode:'manual'},{code:'disabled',name:'Disabled',category:'New',enabled:false}],propertyUrlSync:async o=>{calls.push({acquire:o.code});await new Promise(r=>setTimeout(r,200));return {ran:true}},propertyUrlQueue:async o=>(calls.push({read:o}),{viewSnapshot:true,needsWork:true,rows:rows.filter(r=>r.category===o.category),registerSource:'server',queueState:'current',actionsAllowed:true,countsKnown:true,counts:{pending:7,new:7},filters:{sources:[{code:'new',name:'RedSP'},{code:'used',name:'Mediaelx'}],types:['Apartment']}}),propertyUrlApprove:async x=>{calls.push(x);return {results:x.items.map(i=>({code:i.code,id:i.id,published:x.publish,approved:true}))}}};await window.cbpmPropertyManager.init(api,(...v)=>calls.push(v),()=>({}),()=>{},{});window.cbpmPropertyManager.renderCanvas();}''')
 assert pg.locator('.pm-main-tabs button').all_text_contents()==['Publiserte eiendommer','Eiendomsfeed New','Eiendomsfeed Used']
 assert pg.evaluate("calls.filter(x=>x.acquire||x.read).length")==0
 pg.locator('[data-property-mode=queue]').click();pg.locator('[data-queue-check]').first.wait_for();pg.wait_for_function("!document.querySelector('[data-queue-refresh]').disabled")
 assert pg.evaluate("calls.filter(x=>x.acquire).length")==0
 before=pg.evaluate("calls.filter(x=>x.read).length")
 pg.locator('[data-property-mode=resale]').click();pg.wait_for_function("document.querySelectorAll('[data-queue-check]').length===3")
 pg.wait_for_function("!document.querySelector('[data-queue-refresh]').disabled")
 assert pg.evaluate("n=>calls.filter(x=>x.read).slice(n).map(x=>x.read.category)",before)==['Existing','Existing']
 assert pg.evaluate("calls.filter(x=>x.acquire).length")==0
 pg.locator('[data-queue-refresh]').click();pg.wait_for_function("calls.some(x=>x.acquire==='used')")
 assert pg.locator('[data-queue-refresh]').is_disabled()
 pg.wait_for_function("!document.querySelector('[data-queue-refresh]').disabled")
 assert pg.evaluate("calls.filter(x=>x.acquire).map(x=>x.acquire)")==['used']
 pg.locator('[data-property-mode=queue]').click();pg.wait_for_function("document.querySelectorAll('[data-queue-check]').length===4")
 pg.wait_for_function("!document.querySelector('[data-queue-refresh]').disabled")
 pg.locator('[data-queue-refresh]').click();pg.wait_for_function("calls.some(x=>x.acquire==='new')");pg.wait_for_function("!document.querySelector('[data-queue-refresh]').disabled")
 assert pg.evaluate("calls.filter(x=>x.acquire).map(x=>x.acquire)")==['used','new'];assert not errors,errors
 print('PASS: actual property UI, mock IPC: opening and switching tabs does not acquire; explicit update acquires selected category only; disabled source excluded; duplicate click disabled.');b.close()
