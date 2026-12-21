"""v327 layout and workflow acceptance, real UI modules with simulated IPC, including 404."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for kind,pre in [('furniture','ve'),('rentals','re')]:
  pg=b.new_page(viewport={'width':1580,'height':960});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.set_default_timeout(5000)
  pg.set_content('<div id="root" style="margin-left:213px;margin-top:84px;background:#e9f0f8;min-height:calc(100vh - 84px)"></div>')
  for f in ['style.css','module-management.css','content-register.css','furniture-workspace.css','furniture-editor.css','rental-editor.css']:pg.add_style_tag(content=(ui/f).read_text())
  for f in ['confirmation-dialog.js','workspace-kpi.js','register-splitter.js','content-register.js','furniture-editor.js','rental-editor.js','furniture-workspace.js']:pg.evaluate((ui/f).read_text())
  pg.evaluate('''kind=>{window.calls=[];window.up=true;window.record=null;window.rev=null;window.kind=kind;window.fresh=()=>kind==='furniture'?{id:'package-test',slug:'',supplierId:'',status:'draft',category:'complete',title:{},summary:{},description:{},price:{kind:'request',currency:'EUR',amount:null,taxIncluded:false,deliveryIncluded:false,installationIncluded:false,validFrom:''},advisorId:'',bedrooms:0,propertyTypes:[],featured:false,isDemo:false,sortOrder:0,media:{cover:'',gallery:[]},highlights:[],rooms:[],options:[],delivery:{description:{},included:false},faq:[],linkedProperties:[]}:{id:'rental-test',slug:'',reference:'',isDemo:false,status:'draft',title:{},description:{},type:'',town:'',province:'',country:'',guests:2,beds:1,baths:1,areaM2:null,price:{currency:'EUR',unit:'night',from:null},media:{cover:'',gallery:[]},amenities:[],houseRules:{}};const db=async i=>{calls.push(i);if(i.action==='editor-open'&&i.id===null)return {revision:rev,isNew:true,record:fresh(),images:[],suppliers:[],published:false,offline:!up,connectionError:up?'':'HTTP_404'};if(!up)throw Error("Error invoking remote method 'wset:database': Error: HTTP_404");if(i.action==='editor-open'&&i.id!==null)return {revision:rev,isNew:false,record:structuredClone(record),images:[],suppliers:[],published:false};if(i.action==='register')return {revision:rev,items:record?[{id:record.id,title:record.title,reference:record.slug,published:false,pending:true,eligible:false,demo:false,details:{category:record.category||record.type,price:record.price}}]:[]};if(i.action==='editor-save'){record=structuredClone(i.record);rev='a'.repeat(64);return {revision:rev,id:record.id,record,suppliers:[],published:false};}throw Error('Unexpected action');};window.api={mediaList:async()=>[],furnitureDatabase:db,rentalDatabase:db,translateContent:async ({target,text})=>({text:target+': '+text})};const languages=[{code:'no',name:'Norsk'},{code:'en',name:'English'},{code:'es',name:'Español'}];if(kind==='furniture'){window.params={project:{root:'/tmp/test',projectSession:'x',site:{defaultLanguage:'no',languages,furnitureCatalog:{version:1,suppliers:[],packages:[]}}},api,toast:()=>{}};window.wsetFurnitureWorkspace.mount(document.getElementById('root'),params);}else window.wsetRentalEditor.mount(document.getElementById('root'),{api,lang:'no',languages});}''',kind)
  def title_wait():
   if kind=='rentals':pg.locator('.rd-intro').wait_for()
   else:pg.locator('.ve-summary').wait_for()
  def title_fill(value):
   if kind=='rentals':pg.locator('.rd-intro [data-card=details]').click()
   else:pg.locator('.ve-summary [data-card=package]').click()
   pg.locator(f'[data-{pre}-local=title]').fill(value)
   pg.locator(f'[data-{pre}=modal-apply]').click()
  def title_value():
   if kind=='rentals':pg.locator('.rd-intro [data-card=details]').click()
   else:pg.locator('.ve-summary [data-card=package]').click()
   value=pg.locator(f'[data-{pre}-local=title]').input_value()
   pg.locator(f'dialog [data-{pre}=modal-cancel]').first.click()
   return value
  def rental_field(k,v):
   group={'reference':'status','type':'facts','province':'location','country':'location','price':'price','town':'details','areaM2':'details'}[k]
   if group in ('status','facts','location'):pg.locator(f'[data-re=tab][data-tab={group}]').click()
   pg.locator(f'.re-preview [data-card={group}]').first.click()
   pg.locator(f'[data-re-field={k}]').fill(v);pg.locator('[data-re=modal-apply]').click()
  pg.locator('[data-cr=pending]').click()
  pg.get_by_role('button',name='+ Legg til',exact=True).click()
  title_wait()
  assert title_value()==''
  pg.locator(f'[data-{pre}=save]').click()
  pg.get_by_text('Arbeidsversjonen er lagret i databasen.',exact=False).wait_for()
  assert pg.evaluate("calls.filter(x=>x.action==='editor-save').length===1 && record.slug==='' && Object.keys(record.title).length===0 && record.media.cover==='' && (kind==='furniture'?record.supplierId==='':record.price.from===null)")
  pg.locator(f'[data-{pre}=publish]').click()
  pg.get_by_text('Mangler før publisering:',exact=False).wait_for()
  assert pg.evaluate("!calls.some(x=>x.action==='distribute')")
  pg.locator(f'[data-{pre}=back]').click()
  pg.get_by_text('Uten navn',exact=True).first.wait_for()
  pg.locator('[data-cr=edit]').first.click()
  title_wait()
  assert title_value()==''
  title_fill('Arbeid pågår')
  pg.locator(f'[data-{pre}=save]').click()
  pg.get_by_text('Arbeidsversjonen er lagret i databasen.',exact=False).wait_for()
  assert pg.evaluate("record.title.no==='Arbeid pågår' && calls.filter(x=>x.action==='editor-save').length===2 && !calls.some(x=>x.action==='distribute')")
  assert not errors,errors
  print('PASS',kind,': completely empty save, publication guard, register reopen, partial save; simulated IPC.')
  pg.close()
 b.close()
