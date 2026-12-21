from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1552,'height':960});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+ (ui/'style.css').read_text()+'</style><div id="pm-workspace" class="pm-workspace" hidden></div><div class="settings-workspace"><div class="sw-main"><div data-manual-feed-host></div></div></div>');pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text())
 pg.evaluate('''async()=>{window.calls=[];const record={records:[],files:[{filename:'feed-nybygg-7f7ce9ae.xml',originalFilename:'nybygg.xml',category:'New',count:15,modifiedAt:'2026-12-06T08:57:22Z'}],errors:[],total:15,page:1,pages:1};const api={propertyLocalCatalog:async()=>record,propertyLocalImport:async(...args)=>{calls.push(['import',...args]);return {count:15,originalFilename:'nybygg.xml'}},propertyOpenFeedFolder:async()=>calls.push(['xml-folder']),propertyOpenExistingImages:async()=>calls.push(['image-folder']),propertyXMLTemplate:async()=>{calls.push(['template']);return true}};await window.cbpmPropertyManager.init(api,()=>{},()=>({}),()=>{},{publishCategory:async category=>calls.push(['publish',category])});await window.cbpmPropertyManager.mountManualSources(document.querySelector('[data-manual-feed-host]'));}''')
 assert pg.locator('.pm-file-action-group h3').all_text_contents()==['Importer XML','Filhåndtering','Overfør til server']
 assert pg.locator('[data-manual-feed-host] .pm-register-table tbody tr').count()==1
 for selector,expected in [('[data-update-source]',['import','New','feed-nybygg-7f7ce9ae.xml']),('[data-import-category=New]',['import','New',None]),('[data-import-category=Existing]',['import','Existing',None]),('[data-open-feed-folder]',['xml-folder']),('[data-feed-publish-category=New]',['publish','New']),('[data-feed-publish-category=Existing]',['publish','Existing']),('[data-open-existing-images]',['image-folder']),('[data-local-xml-template]',['template'])]:
  pg.locator(selector).click();pg.wait_for_function('(v)=>calls.some(x=>JSON.stringify(x)===JSON.stringify(v))',arg=expected)
 for w in (1552,1200,1000,800):
  pg.set_viewport_size({'width':w,'height':960});assert pg.locator('[data-manual-feed-host]').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),w
 assert not errors,errors
 print('PASS: existing local XML and image actions, grouped layout, responsive widths; mocked IPC.')
 b.close()
