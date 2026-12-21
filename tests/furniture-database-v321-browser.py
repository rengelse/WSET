"""Real Chromium renderer; all DB calls are simulated. No real server writes."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page(viewport={'width':1488,'height':992});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<html><body><div id="utility-workspace"></div></body></html>')
 for f in ['style.css','furniture-workspace.css']:pg.add_style_tag(content=(ui/f).read_text())
 pg.evaluate('''()=>{window.calls=[];window.messages=[];const supplier={id:'supplier-test',name:'Test',status:'active'};const pkg=(id,demo)=>({id,slug:id,supplierId:supplier.id,status:'published',isDemo:demo,category:'complete',title:{no:id},summary:{no:'Test'},price:{kind:'from',currency:'EUR',amount:100},media:{cover:'/assets/test.webp',gallery:[]},rooms:[]});window.params={project:{root:'/tmp/fixture',projectSession:'fixture',previewBase:'http://localhost:9999',site:{defaultLanguage:'no',languages:[{code:'no',name:'Norsk',enabled:true}],furnitureCatalog:{version:1,suppliers:[supplier],packages:[pkg('package-real',false),pkg('package-demo',true)]}}},api:{mediaList:async()=>[],furnitureDatabase:async input=>{if(input.action==='register')return {revision:null,items:[]};calls.push(input);return {version:'1.2.0',packages:2,published:input.action==='publish'?1:0,changed:true,matched:true}},furnitureArchiveImport:async()=>null},toast:(m,e)=>messages.push({m,e}),change:async()=>true,refreshProjectState:async()=>{},publishFurniture:ids=>calls.push({action:'ftp',ids})};}''')
 pg.evaluate((ui/'confirmation-dialog.js').read_text());pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'content-register.js').read_text());pg.evaluate((ui/'furniture-workspace.js').read_text());pg.evaluate("window.wsetFurnitureWorkspace.mount(document.getElementById('utility-workspace'),window.params)")
 assert pg.locator('.fp-heading-actions').get_by_text('Database',exact=True).count()==0
 assert pg.locator('.fp-register-tabs button').count()==4
 pg.locator('[data-fp-action=register]').click()
 transfer=lambda:pg.locator('[data-fp-action=publish-furniture]').click()
 def choose(name):pg.get_by_role('dialog').get_by_role('button',name=name,exact=True).click()
 transfer();choose('Avbryt');assert pg.evaluate('calls.length')==0
 transfer();choose('FTP');assert pg.locator('input[name=fpPublishPackage]').count()==2;pg.locator('[data-fp-action=publish-selected]').click();assert pg.evaluate('calls[0].action')=='ftp'
 transfer();choose('Database');choose('Hent');pg.wait_for_function("calls.some(x=>x.action==='pull')")
 transfer();choose('Database');choose('Lagre');pg.wait_for_function("calls.some(x=>x.action==='save')")
 transfer();choose('Database');choose('Publiser');pg.locator('input[name=fpPublishPackage]').first.wait_for(state='attached');assert pg.locator('input[name=fpPublishPackage]').count()==1;assert pg.locator('input[name=fpPublishPackage]').input_value()=='package-real';pg.locator('[data-fp-action=publish-selected]').click();pg.wait_for_function("calls.some(x=>x.action==='publish')")
 assert pg.evaluate("calls.find(x=>x.action==='publish').ids")==['package-real'];assert not errors,errors
 print('PASS: legacy register actions retained with approved server tabs; existing FTP selection; database pull/save/publish via existing dialog; demo excluded from DB publication (simulated IPC).');b.close()
