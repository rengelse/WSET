from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+(ui/'style.css').read_text()+'</style><div id="pm-workspace"></div><div id="new-files"></div><div id="resale-files"></div>')
 pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text())
 pg.evaluate('''async()=>{window.calls=[];const files=[{filename:'new.xml',category:'New',count:2},{filename:'resale.xml',category:'Existing',count:4}];const api={propertyLocalCatalog:async o=>{calls.push(o);return {files,errors:['New/new.xml: error','Existing/resale.xml: error']};}};await cbpmPropertyManager.init(api,()=>{},()=>({}),()=>{},{});await cbpmPropertyManager.mountManualSources(document.querySelector('#new-files'),()=>true,'New');await cbpmPropertyManager.mountManualSources(document.querySelector('#resale-files'),()=>true,'Existing');}''')
 n=pg.locator('#new-files');r=pg.locator('#resale-files')
 assert n.get_by_text('new.xml',exact=True).count()>=1 and n.get_by_text('resale.xml',exact=True).count()==0
 assert r.get_by_text('resale.xml',exact=True).count()>=1 and r.get_by_text('new.xml',exact=True).count()==0
 assert n.locator('[data-import-category=New]').count()==1 and n.locator('[data-import-category=Existing]').count()==0
 assert r.locator('[data-import-category=Existing]').count()==1 and r.locator('[data-import-category=New]').count()==0
 assert n.locator('[data-open-existing-images]').count()==0 and r.locator('[data-open-existing-images]').count()==1
 assert pg.evaluate('calls.slice(-2).map(c=>c.category)')==['New','Existing'];assert not errors,errors
 print('PASS: scoped local XML files, errors and actions');b.close()
