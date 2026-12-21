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
  for f in ['workspace-kpi.js','register-splitter.js','content-register.js','furniture-editor.js','rental-editor.js','furniture-workspace.js']:pg.evaluate((ui/f).read_text())
  pg.evaluate('''kind=>{window.calls=[];window.up=false;window.record=null;window.rev=null;window.kind=kind;window.fresh=()=>kind==='furniture'?{id:'package-test',slug:'',supplierId:'',status:'draft',category:'complete',title:{},summary:{},description:{},price:{kind:'request',currency:'EUR',amount:null,taxIncluded:false,deliveryIncluded:false,installationIncluded:false,validFrom:''},advisorId:'',bedrooms:0,propertyTypes:[],featured:false,isDemo:false,sortOrder:0,media:{cover:'',gallery:[]},highlights:[],rooms:[],options:[],delivery:{description:{},included:false},faq:[],linkedProperties:[]}:{id:'rental-test',slug:'',reference:'',isDemo:false,status:'draft',title:{},description:{},type:'',town:'',province:'',country:'',guests:2,beds:1,baths:1,areaM2:null,price:{currency:'EUR',unit:'night',from:null},media:{cover:'',gallery:[]},amenities:[],houseRules:{}};const db=async i=>{calls.push(i);if(i.action==='editor-open'&&i.id===null)return {revision:rev,isNew:true,record:fresh(),images:[],suppliers:[],published:false,offline:!up,connectionError:up?'':'HTTP_404'};if(!up)throw Error("Error invoking remote method 'wset:database': Error: HTTP_404");if(i.action==='register')return {revision:rev,items:record?[{id:record.id,title:record.title,reference:record.slug,published:false,pending:true,eligible:true,demo:false,details:{category:record.category||record.type,price:record.price}}]:[]};if(i.action==='editor-save'){record=structuredClone(i.record);if(kind==='furniture')record.supplierId='supplier-new';rev='a'.repeat(64);return {revision:rev,id:record.id,record,suppliers:[{id:'supplier-new',name:'Test',status:'active'}],published:false};}throw Error('Unexpected action');};window.api={mediaList:async()=>[],furnitureDatabase:db,rentalDatabase:db,translateContent:async ({target,text})=>({text:target+': '+text})};const languages=[{code:'no',name:'Norsk'},{code:'en',name:'English'},{code:'es',name:'Español'}];if(kind==='furniture'){window.params={project:{root:'/tmp/test',projectSession:'x',site:{defaultLanguage:'no',languages,furnitureCatalog:{version:1,suppliers:[],packages:[]}}},api,toast:()=>{}};window.wsetFurnitureWorkspace.mount(document.getElementById('root'),params);}else window.wsetRentalEditor.mount(document.getElementById('root'),{api,lang:'no',languages});}''',kind)
  pg.get_by_role('alert').wait_for();assert pg.get_by_text('Ukjent antall').count()==1
  assert pg.locator('.pm-main-tabs button').count()==2
  assert pg.get_by_role('button',name='+ Legg til',exact=True).count()==0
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
  assert pg.get_by_role('button',name='+ Legg til',exact=True).is_enabled()
  assert pg.locator('[data-cr=apply]').is_disabled()
  assert pg.get_by_text('Hent database',exact=True).count()==0
  pg.get_by_role('button',name='+ Legg til',exact=True).click()
  title_wait()
  assert pg.locator('.pd-visual-languages').count()==1
  hero=pg.locator('.pd-visual-hero');panel=pg.locator('.ve-summary' if kind=='furniture' else '.rd-book');tabs=pg.locator('.ve-content .pd-listing-tabs' if kind=='furniture' else '.rd-tabs');
  assert hero.evaluate("e=>getComputedStyle(e).backgroundColor")=='rgb(228, 234, 240)'
  assert panel.evaluate("e=>getComputedStyle(e).backgroundColor")=='rgb(255, 255, 255)'
  assert 'Georgia' not in panel.evaluate("e=>getComputedStyle(e).fontFamily")
  import os
  if os.environ.get('WSET_TEST_SCREENSHOT_DIR'):pg.screenshot(path=str(Path(os.environ['WSET_TEST_SCREENSHOT_DIR'])/(kind+'-v327.png')),full_page=True)
  h=hero.bounding_box();t=tabs.bounding_box();a=panel.bounding_box();assert h['x']<a['x'] and t['y']-h['y']-h['height']<155,(h,t,a)
  assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert pg.locator(f'[data-{pre}=translate]').is_disabled()
  title_fill('Nytt objekt')
  assert pg.locator(f'[data-{pre}=translate]').is_enabled(), 'Translation must activate while editing without switching languages'
  assert pg.locator('.pd-save-status').inner_text()=='Ikke lagret'
  if kind=='furniture':
   pg.locator('[data-tab=status]').click();pg.locator('[data-card=status]').click();pg.locator('[data-ve-field=advisorId]').fill('advisor-test');pg.locator('[data-ve=modal-apply]').click();pg.locator('[data-tab=contents]').click();assert pg.locator('[data-ve-field=advisorId]').count()==0
   pg.locator('[data-tab=status]').click();pg.locator('[data-card=status]').click();assert pg.locator('[data-ve-field=advisorId]').input_value()=='advisor-test';pg.locator('[data-ve=modal-apply]').click();pg.locator('[data-tab=contents]').click()
  else:
   pg.locator('[data-tab=amenities]').click();pg.locator('.rd-info [data-card=amenities]').click();pg.locator('[data-re=add-amenity][data-code=wifi]').click();assert pg.locator('[data-re=remove-amenity][data-code=wifi]').count()==1;pg.locator('[data-re=remove-amenity][data-code=wifi]').click();assert pg.locator('[data-re=add-amenity][data-code=wifi]').count()==1;pg.locator('[data-re=modal-apply]').click();pg.locator('[data-tab=about]').click()
  print('PASS',kind,': property editor background, WSET cards, gallery/tabs within 155px, no horizontal overflow, live language status and functional tabs')
  assert pg.get_by_text('Serveren er ikke tilgjengelig.',exact=False).count()==1
  pg.locator(f'[data-{pre}-source]').select_option('en');title_fill('Manual English');pg.locator(f'[data-{pre}-source]').select_option('no')
  pg.locator(f'[data-{pre}=language][data-language=no]').click();pg.locator(f'[data-{pre}=translate]').click()
  pg.get_by_text('felt oversatt.',exact=False).wait_for()
  pg.locator(f'[data-{pre}=language][data-language=en]').click();assert title_value()=='Manual English'
  pg.locator(f'[data-{pre}=language][data-language=es]').click();assert title_value()=='es: Nytt objekt'
  pg.locator(f'[data-{pre}=language][data-language=no]').click()
  if kind=='furniture':
   pg.locator('.ve-summary [data-card=package]').click();pg.locator('[data-ve-supplier]').fill('Test');assert pg.locator('dialog [data-ve-local=title]').count()==1;pg.locator('[data-ve=modal-apply]').click();pg.locator('.ve-gallery [data-card=images]').click();assert pg.locator('dialog [data-ve-file=gallery]').count()==1;pg.locator('dialog [data-ve=modal-cancel]').first.click()
  else:
   import base64
   for k,v in {'town':'Calpe','areaM2':'100','price':'145','reference':'RNT-TEST','type':'Villa','province':'Alicante','country':'España'}.items():
    rental_field(k,v)
   pg.locator('[data-re=tab][data-tab=about]').click()
   pg.locator('.rd-info [data-card=about]').click();pg.locator('[data-re-local=description]').fill('Beskrivelse');pg.locator('[data-re=modal-apply]').click()
   pg.locator('.rd-gallery [data-card=images]').click();pg.locator('[data-re-files]').set_input_files({'name':'cover.png','mimeType':'image/png','buffer':base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTb0AAAAASUVORK5CYII=')});pg.locator('.re-dialog .pd-photo').wait_for();pg.locator('[data-re=modal-apply]').click();pg.locator('.rd-main-image img').wait_for()
  pg.locator(f'[data-{pre}=save]').click();pg.get_by_role('alert').wait_for();assert pg.evaluate("!calls.some(x=>x.action==='editor-save')")
  assert title_value()=='Nytt objekt'
  pg.evaluate('up=true');pg.locator(f'[data-{pre}=save]').click();pg.get_by_text('Arbeidsversjonen er lagret i databasen.',exact=False).wait_for();assert pg.evaluate("calls.filter(x=>x.action==='editor-save').length===1 && record.title.en==='Manual English'")
  pg.locator(f'[data-{pre}=back]').click();pg.get_by_text('Nytt objekt',exact=True).wait_for();assert pg.locator('.pm-main-tabs button').count()==2
  assert not errors,errors;print('PASS',kind,': HTTP 404 is not empty register; new visual editor available, translation preserves existing text; unavailable save cannot write; reconnect saves draft; two register tabs.')
  pg.close()
 # register metadata and filters, authoritative public details instead of private draft data
 pg=b.new_page(viewport={'width':1600,'height':1000});pg.set_content('<div id="root"></div>');pg.evaluate((ui/'content-register.js').read_text());pg.evaluate('''()=>{const items=Array.from({length:31},(_,i)=>({id:'p'+i,title:{no:'Utkast '+i},publicTitle:{no:'Publisert '+i},reference:'draft'+i,publicReference:'pub'+i,published:true,pending:true,eligible:true,demo:false,details:{category:'premium',supplier:'Private',price:{amount:9999}},publicDetails:{category:i<15?'complete':'outdoor',supplier:'Public',price:{amount:100,currency:'EUR'}}}));window.wsetContentRegister.mount(document.getElementById('root'),{kind:'furniture',api:{furnitureDatabase:async()=>({revision:'a'.repeat(64),items})}})}''');pg.get_by_text('Publisert 0',exact=True).wait_for();assert pg.locator('tbody tr').count()==25;assert pg.get_by_text('Private',exact=True).count()==0;pg.locator('[data-cr=next]').click();assert pg.locator('tbody tr').count()==6;pg.locator('[data-cr-filter=category]').select_option('complete');assert pg.locator('tbody tr').count()==15;pg.locator('[data-cr=grid]').click();assert pg.locator('.cr-grid-card').count()==15;pg.locator('[data-cr=pending]').click();assert pg.get_by_text('Utkast 0',exact=True).count()==1;assert pg.get_by_text('Private',exact=False).count()>0;print('PASS: public/private metadata, category filtering, list/grid and 25-row pagination.')
 b.close()
