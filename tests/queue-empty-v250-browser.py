from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1600,'height':950});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+(ui/'style.css').read_text()+'</style><div id="pm-workspace" class="pm-workspace"></div>');pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text());pg.evaluate('''async()=>{window.calls=0;window.flags={needsWork:false,activeSupplier:false,configuredSupplier:true};const empty={viewSnapshot:true,rows:[],registerSource:'empty',counts:{pending:0,new:0,price:0,changed:0,missing:0,returned:0,link:0,duplicate:0,rejected:0,draft:0},filters:{sources:[],types:[]}};const api={propertyLocalCatalog:async()=>({records:[],files:[],errors:[],total:0,page:1,pages:1,registerSource:'server'}),propertyUrlQueue:async o=>{if(o.probeOnly)return flags.needsWork?flags:{...flags,...empty};calls++;return {...empty,registerSource:'server'};}};await window.cbpmPropertyManager.init(api,()=>{},()=>({}),()=>{},{});window.cbpmPropertyManager.renderCanvas();}''')
 def reopen():
  pg.locator('[data-property-mode=local]').click();pg.locator('[data-property-mode=queue]').click()
 pg.locator('[data-property-mode=queue]').click();pg.get_by_text('Ingen XML-feed er aktivert.',exact=True).wait_for();assert pg.locator('[data-queue-refresh]').is_disabled();assert pg.evaluate('calls')==0
 pg.evaluate('flags.activeSupplier=true');reopen();pg.get_by_text('Ingen validert XML-feed er tilgjengelig.',exact=True).wait_for();assert pg.locator('[data-queue-refresh]').is_disabled();assert pg.evaluate('calls')==0
 pg.evaluate('flags.needsWork=true');reopen();pg.get_by_text('Importkøen for nybygg er tom.',exact=True).wait_for();assert pg.locator('[data-queue-refresh]').is_enabled();assert pg.evaluate('calls')==1
 pg.locator('#queue-query').fill('missing');pg.locator('[data-queue-search]').click();pg.get_by_text('Ingen boliger i dette utvalget.',exact=True).wait_for();assert pg.evaluate('calls')==1;assert not errors,errors
 print('PASS: configured but disabled, enabled without snapshot, empty validated queue, filtered queue and disabled refresh')
 b.close()
