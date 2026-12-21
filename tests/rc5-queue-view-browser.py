from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1600,'height':950});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+(ui/'style.css').read_text()+'</style><div id="pm-workspace" class="pm-workspace"></div>');pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text());pg.evaluate('''async()=>{window.calls={queue:0,catalog:0};window.releaseRefresh=null;const rows=Array.from({length:60},(_,i)=>({code:'test',id:'id'+i,reference:'REF-'+i,type:'Villa',town:'Orihuela',source:'Test',category:'New',price:250000+i,currency:'EUR',mode:'manual',sha256:'a'.repeat(64),reviewStatus:i===59?'rejected':i%2?'review':'new',changeType:i%2?'price':'new',bulkAction:i===59?'restore-rejected':i%2?'price':'new',images:[]}));const api={propertyUrlSources:async()=>[{code:"test",category:"New",enabled:true,name:"Test"}],propertyUrlSync:async()=>({ran:true}),propertyLocalCatalog:async()=>{calls.catalog++;return {records:[],files:[],errors:[],total:0,page:1,pages:1,registerSource:'server'}},propertyUrlQueue:async o=>{if(o.probeOnly)return {needsWork:true};calls.queue++;if(calls.queue===2)await new Promise(r=>window.releaseRefresh=r);if(!o.viewSnapshot)throw Error('unexpected full query');return {viewSnapshot:true,rows,registerSource:'server',counts:{pending:59,new:30,price:29,rejected:1},filters:{sources:[{code:'test',name:'Test'}],types:['Villa']}}}};await window.cbpmPropertyManager.init(api,()=>{},()=>({}),()=>{},{});window.cbpmPropertyManager.renderCanvas();}''')
 pg.locator('[data-property-mode=queue]').click();pg.locator('[data-queue-property]').first.wait_for();assert pg.evaluate('calls.queue')==1
 pg.locator('[data-queue-status=new]').click();assert pg.locator('tbody tr').count()==25
 pg.locator('[data-queue-page=next]').click();assert pg.locator('tbody tr').count()==5
 pg.locator('[data-queue-status=price]').click();assert pg.locator('tbody tr').count()==25
 pg.locator('[data-queue-status=rejected]').click();assert pg.locator('tbody tr').count()==1
 pg.locator('[data-queue-status=""]').click();pg.locator('#queue-query').fill('REF-12');pg.locator('[data-queue-search]').click();assert pg.locator('tbody tr').count()==1
 pg.locator('#queue-query').fill('');pg.locator('[data-queue-search]').click();pg.locator('#queue-page-size').select_option('50');assert pg.locator('tbody tr').count()==50
 pg.locator('[data-queue-view=grid]').click();assert pg.locator('.pm-property-card').count()==50;pg.locator('[data-queue-view=list]').click()
 assert pg.evaluate('calls.queue')==1
 pg.locator('[data-queue-refresh]').click();pg.wait_for_function('window.releaseRefresh!==null');assert pg.locator('tbody tr').count()==50;pg.locator('[data-queue-status=new]').click();assert pg.locator('tbody tr').count()==30;assert pg.evaluate('calls.queue')==2
 pg.evaluate('releaseRefresh()');pg.wait_for_function("!document.body.innerText.includes('Oppdaterer importkø i bakgrunnen')");assert pg.locator('tbody tr').count()==30;assert not errors,errors
 print('PASS: actual Chromium renderer with mocked IPC; category/search/page/page size/view all keep server call count at 1; second explicit refresh preserves list and latest filter.')
 b.close()
