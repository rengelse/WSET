from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page(viewport={'width':1600,'height':950});errors=[];pg.set_default_timeout(5000);pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept())
 pg.set_content('<div id="root" style="margin-left:213px;margin-top:84px;min-height:800px;background:#f2f5fa"></div>');pg.route('https://**/*',lambda route:route.abort());pg.route('https://wset.test/**',lambda route:route.fulfill(body=(ui/'flags'/route.request.url.rsplit('/',1)[-1]).read_bytes(),content_type='image/svg+xml'));pg.evaluate("document.head.insertAdjacentHTML('afterbegin','<base href=\"https://wset.test/\">')")
 for f in ['style.css','module-management.css','content-register.css','rental-editor.css']:pg.add_style_tag(content=(ui/f).read_text())
 for f in ['confirmation-dialog.js','workspace-kpi.js','register-splitter.js','content-register.js','rental-editor.js']:pg.evaluate((ui/f).read_text())
 pg.evaluate('''()=>{window.calls=[];window.rev=null;window.record=null;window.media=[];window.published=false;window.failDelete=false;window.cancelDelete=false;window.api={translateContent:async ({target,text})=>({text:target+': '+text}),rentalDatabase:async i=>{calls.push(structuredClone(i));switch(i.action){case 'register':return {revision:rev,items:record?[{id:record.id,title:record.title,publicTitle:published?record.title:null,reference:record.reference,publicReference:published?record.reference:null,published,pending:!published,eligible:true,demo:false,details:{category:record.type,price:record.price},publicDetails:{category:record.type,price:record.price}}]:[]};case 'editor-open':return {revision:rev,isNew:i.id===null,record:i.id===null?{id:'rental-test',slug:'',reference:'',isDemo:false,status:'draft',title:{},description:{},type:'',town:'',province:'',country:'',guests:2,beds:1,baths:1,areaM2:null,price:{currency:'EUR',unit:'night',from:null},media:{cover:'',gallery:[]},amenities:[],houseRules:{}}:structuredClone(record),images:i.id===null?[]:media,published:i.id!==null&&published};case 'editor-save':record=structuredClone(i.record);media=[...media,...i.images];rev='a'.repeat(64);return {revision:rev,id:record.id,published};case 'distribute':published=true;rev='b'.repeat(64);return {revision:rev};case 'editor-discard':if(cancelDelete)return null;if(failDelete)throw Error('Registeret er endret.');if(published)throw Error('PUBLISHED_DELETE');record=null;media=[];rev='c'.repeat(64);return {revision:rev};default:throw Error('Unexpected action');}}};window.wsetRentalEditor.mount(document.getElementById('root'),{api,lang:'no',languages:[{code:'no',name:'Norsk'},{code:'en',name:'English'},{code:'es',name:'Español'}],templateId:'property.mediterranean-essence'});}''')
 def click(sel):pg.locator(sel).first.click()
 def edit(kind):click(f'.re-preview [data-card={kind}]' if kind!='amenities' else '.re-highlights [data-card=amenities]');pg.locator('dialog[open]').wait_for()
 def tab(t):click(f'[data-re=tab][data-tab={t}]')
 def apply():click('[data-re=modal-apply]')
 def local(k,v):pg.locator(f'[data-re-local={k}]').fill(v)
 def field(k,v):pg.locator(f'[data-re-field={k}]').fill(v)
 def open_new():click('[data-cr=pending]');click('[data-cr=new]');pg.locator('.rd-intro').wait_for()
 open_new()
 assert pg.locator('.rd-tabs [role=tab]').count()==6
 assert pg.locator('.rd-gallery').bounding_box()['x']<pg.locator('.rd-intro').bounding_box()['x']<pg.locator('.rd-book').bounding_box()['x']
 assert abs(pg.locator('.rd-gallery').bounding_box()['y']-pg.locator('.rd-book').bounding_box()['y'])<=1
 assert pg.locator('.re-workspace .pm-header-nav').bounding_box()['y']<pg.locator('.pd-listing-toolbar').bounding_box()['y']
 assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert pg.locator('[data-re=preview],[data-re=editing],.rd-form,.pd-visual-contact,.pd-visual-website-action').count()==0
 assert pg.locator('.re-preview input,.re-preview textarea,.re-preview select').count()==0
 assert pg.locator('.pd-language-flag').count()==3
 pg.wait_for_function("[...document.querySelectorAll('.pd-language-flag')].every(i=>i.complete&&i.naturalWidth>0)")
 # An entirely incomplete draft can be saved; publication is separate.
 click('[data-re=save]');pg.get_by_text('Arbeidsversjonen er lagret i databasen.',exact=False).wait_for();assert pg.evaluate("record.price.from===null && Object.keys(record.title).length===0 && calls.filter(x=>x.action==='editor-save').length===1")
 click('[data-re=publish]');pg.get_by_text('Mangler før publisering:',exact=False).wait_for();assert not pg.evaluate("calls.some(x=>x.action==='distribute')")
 edit('details');local('title','Villa Mar Azul');field('town','Moraira');field('areaM2','180');field('guests','6');field('beds','3');field('baths','2');apply();assert pg.locator('.rd-intro h2').inner_text()=='Villa Mar Azul'
 edit('price');field('price','999');click('[data-re=modal-cancel]');assert pg.locator('.rd-book .pd-listing-price').inner_text()=='Pris ikke oppgitt'
 edit('price');field('price','185');apply();assert pg.locator('.rd-book .pd-listing-price').inner_text()=='Fra € 185 / natt'
 tab('about');edit('about');local('description','Romslig villa i Moraira med privat basseng og plass til seks gjester.');apply()
 tab('facts');edit('facts');field('type','Villa');apply();tab('location');edit('location');field('province','Alicante');field('country','España');apply();tab('status');edit('status');field('reference','RNT-TEST');apply();tab('rules');edit('rules');local('houseRules','Ingen røyking');apply()
 edit('amenities');click('[data-re=add-amenity][data-code=wifi]');click('[data-re=add-amenity][data-code=private-pool]');apply();assert pg.locator('.re-highlights li').count()==2
 edit('amenities');click('[data-re=remove-amenity][data-code=wifi]');pg.keyboard.press('Escape');assert pg.locator('.re-highlights li').count()==2
 click('[data-re=language][data-language=en]');edit('details');local('title','Villa English');apply();click('[data-re=language][data-language=no]');click('[data-re=translate]');pg.get_by_text('felt oversatt.',exact=False).wait_for();click('[data-re=language][data-language=en]');assert pg.locator('.rd-intro h2').inner_text()=='Villa English';click('[data-re=language][data-language=no]')
 tab('about');box=pg.locator('.rd-gallery').bounding_box();edit('images');assert pg.locator('.rd-gallery').bounding_box()==box
 pg.locator('[data-re-files]').set_input_files([{'name':'cover.webp','mimeType':'image/webp','buffer':(ui/'branding/login-coast.webp').read_bytes()},{'name':'second.webp','mimeType':'image/webp','buffer':(ui/'branding/login-coast.webp').read_bytes()}]);pg.wait_for_function("document.querySelectorAll('.re-dialog .pd-photo').length===2");click('[data-re=cover][data-index="1"]');apply();assert pg.locator('.rd-main-image img').evaluate('(e)=>e.complete&&e.naturalWidth>0')
 click('[data-re=save]');pg.get_by_text('Arbeidsversjonen er lagret i databasen.',exact=False).wait_for();assert pg.evaluate("record.title.en==='Villa English' && record.price.from===185 && record.amenities.length===2 && record.media.gallery.length===1")
 # Render realistic sample fixture photo only for screenshots (not a live listing).
 if os.environ.get('WSET_TEST_SCREENSHOT_DIR'):
  d=Path(os.environ['WSET_TEST_SCREENSHOT_DIR']);d.mkdir(exist_ok=True,parents=True)
  pg.screenshot(path=str(d/'Utleieeditor.png'));edit('images');pg.screenshot(path=str(d/'Bildeadministrasjon.png'));apply();edit('details');pg.screenshot(path=str(d/'Boligopplysninger.png'));click('[data-re=modal-cancel]')
 click('[data-re=publish]');pg.get_by_text('Utleieboligen er publisert',exact=False).wait_for();assert pg.evaluate('published')
 click('[data-re=back]');click('[data-cr=published]');pg.get_by_text('Villa Mar Azul',exact=True).first.wait_for();pg.locator('[data-cr=edit]').first.click();pg.locator('.rd-intro').wait_for();edit('details');local('title','Ulagret tittel');apply();n=pg.evaluate("calls.filter(x=>['editor-save','editor-discard','distribute'].includes(x.action)).length");click('[data-re=discard]');pg.locator('.wset-system-modal[open] footer button').last.click();pg.locator('[data-cr=published]').wait_for();assert pg.evaluate("record.title.no==='Villa Mar Azul' && published && calls.filter(x=>['editor-save','editor-discard','distribute'].includes(x.action)).length")==n
 # Simulate unpublishing through register on server; exercise draft deletion cancellation, conflict and success.
 pg.evaluate('published=false');open_new();click('[data-re=discard]');pg.locator('.wset-system-modal[open] footer button').last.click();pg.locator('[data-cr=pending]').wait_for();assert pg.evaluate("record.title.no==='Villa Mar Azul' && !calls.some(x=>x.action==='editor-discard')")
 click('[data-cr=refresh]');pg.locator('[data-cr=edit]').first.click();pg.locator('.rd-intro').wait_for();pg.evaluate('cancelDelete=true');click('[data-re=discard]');pg.wait_for_function("!document.querySelector('[data-re=discard]').disabled");assert pg.locator('.rd-intro').count()==1
 pg.evaluate('cancelDelete=false;failDelete=true');click('[data-re=discard]');pg.get_by_text('Registeret er endret.',exact=True).wait_for();assert pg.locator('.rd-intro').count()==1;assert pg.locator('[data-re=discard]').is_disabled()
 click('[data-re=back]');pg.locator('[data-cr=edit]').first.click();pg.locator('.rd-intro').wait_for();pg.evaluate('failDelete=false');click('[data-re=discard]');pg.locator('[data-cr=pending]').wait_for();assert pg.evaluate('record===null')
 assert not errors,errors
 print('PASS rental WYSIWYG, flags, all six tabs, modal apply/cancel/Escape, manual translations, incomplete draft, image ordering, publish, published discard, draft deletion cancellation/conflict/success (simulated IPC).');b.close()
