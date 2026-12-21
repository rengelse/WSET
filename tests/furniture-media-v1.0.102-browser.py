"""Real furniture UI, shared picker and catalog core; simulated IPC and file import."""
from pathlib import Path
import json, os, subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
site={'defaultLanguage':'no','languages':[{'code':'no','name':'Norsk'},{'code':'en','name':'English'}],'team':[]}
node="""import {readFileSync} from 'node:fs';import {applyFurnitureCommand} from './designer/core/furniture-catalog.mjs';const {site,command}=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(applyFurnitureCommand(site,command)));"""
def change(site,command):return json.loads(subprocess.check_output(['node','--input-type=module','-e',node],cwd=root,input=json.dumps({'site':site,'command':command}),text=True))
site=change(site,{'action':'furniture:supplier:save','supplier':{'id':'supplier-test','name':'Costa Home Design'}})
site=change(site,{'action':'furniture:package:save','package':{'slug':'coastal-living','title':{'no':'Coastal Living','en':'Coastal Living'},'supplierId':'supplier-test','category':'complete','price':{'kind':'fixed','amount':12900},'bedrooms':3,'media':{'cover':'/assets/stue.webp','gallery':['/assets/bord.webp','/assets/soverom.webp']},'rooms':[{'title':{'no':'Stue'},'items':[{'label':{'no':'Sofa'},'quantity':1,'image':'/assets/stue.webp'}]}]}})
package_id=site['furnitureCatalog']['packages'][0]['id']
source=(ui/'app.js').read_text();picker=source[source.index(' async function pickVisualMedia('):source.index(' async function chooseFieldMedia(')]
mount_source=source[source.index('pickPackageMedia:({value})=>'):source.index(',refreshProjectState:',source.index('pickPackageMedia:({value})=>'))]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1500,'height':940});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept())
 pg.set_content('<body><main id="host" style="margin:0 0 0 180px; min-height:100vh"></main></body>');pg.add_style_tag(content=(ui/'style.css').read_text());pg.add_style_tag(content=(ui/'furniture-workspace.css').read_text());pg.evaluate((ui/'furniture-workspace.js').read_text());pg.expose_function('coreSave',change)
 def route_image(route):
  colors={'stue':'#c0af97','bord':'#aba497','soverom':'#c7bdab','terrasse':'#b6c3b0','lampe':'#d0b99b','stol':'#bbbcac'}; key=route.request.url.split('/')[-1].split('.')[0]; color=colors.get(key,'#e8e1d5')
  route.fulfill(status=200,content_type='image/svg+xml',body=f'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#e4dccf"/><rect x="25" y="95" width="270" height="100" rx="10" fill="{color}"/><rect x="42" y="75" width="110" height="80" rx="8" fill="#d8cdbd"/><rect x="168" y="75" width="110" height="80" rx="8" fill="#c7b69e"/></svg>')
 pg.route('https://example.test/assets/**',route_image)
 pg.evaluate('''site=>{window.project={root:'/demo',projectSession:'abc',site,previewBase:'https://example.test'};window.notes=[];window.current=project;window.media=[];window.navigationEpoch=1;window.projectScope=()=>current.projectSession;window.sameProject=s=>s===current.projectSession;window.esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));window.mediaCategories=()=>[];window.mediaCategoryName=x=>x;window.inMediaCategory=(m,c)=>c==='all';window.mediaFilename=m=>m.originalName;window.mediaSize=()=> '10 KB';window.mediaSrc=m=>m.src;window.mediaPreview=m=>project.previewBase+m.src;window.toast=(m,e)=>notes.push({m,e});window.updateTop=()=>{};window.refreshPreview=()=>{};window.renderAll=()=>mount();window.failSave=false;window.importMode='success';window.importCalls=[];window.assets=['stue','bord','soverom','terrasse'].map(id=>({id,src:'/assets/'+id+'.webp',originalName:id+'.webp',width:320,height:240}));assets.push({id:'video',src:'/assets/videos/demo.mp4',originalName:'Demo.mp4',kind:'video'});window.api={mediaList:async()=>assets,mediaBatch:async req=>{importCalls.push(req);if(importMode==='cancel')return null;if(importMode==='error')throw Error('Testfeil ved import');const uploaded=['lampe','stol'].map(id=>({id,src:'/assets/'+id+'.webp',originalName:id+'.webp',width:320,height:240}));assets.push(...uploaded);return {...current,uploaded,errors:['Kunne ikke lese ødelagt.jpg']};}};}''',site)
 pg.evaluate('(()=>{'+picker+'\nwindow.mediaCallbacks={'+mount_source+'};})()')
 pg.evaluate('''()=>{window.mount=()=>{project=current;wsetFurnitureWorkspace.mount(document.querySelector('#host'),{project,api,toast,...mediaCallbacks,change:async cmd=>{if(failSave)return false;project.site=await coreSave(project.site,cmd);mount();return true;}})};mount();}''')
 def act(a,sel=''):
  button=pg.locator(f'[data-fp-action={a}]{sel}').first
  menu=button.locator('xpath=ancestor::details[1]')
  if menu.count() and not menu.evaluate('(el)=>el.open'):menu.locator('summary').click()
  button.click()
 def tab(a):pg.locator(f'[data-fp-tab={a}]').click()
 def cover():return pg.locator('.fp-cover-image img').get_attribute('src').split('/')[-1] if pg.locator('.fp-cover-image img').count() else ''
 def gallery():return pg.locator('.fp-gallery-image img').evaluate_all('(xs)=>xs.map(x=>x.src.split("/").at(-1))')
 def pick(a,id=None):
  act(a);d=pg.locator('.visual-media-picker');d.wait_for();assert d.locator('[data-vmp=import]').count()==0;assert d.locator('[data-vmp-id=video]').count()==0
  if id is None:d.locator('[data-vmp=cancel]').last.click()
  else:d.locator(f'[data-vmp-id={id}]').click();d.locator('[data-vmp=use]').click()
  pg.wait_for_function("!document.querySelector('[data-fp-save]').disabled")
 act('edit-package');tab('media');assert cover()=='stue.webp' and gallery()==['bord.webp','soverom.webp'];assert pg.locator('.fp-gallery-card').count()==2;assert pg.locator('.fp-package-gallery .fp-main-gallery-card').count()==1;assert pg.locator('.fp-cover-image').evaluate('(el)=>el.clientWidth')==pg.locator('.fp-gallery-image').first.evaluate('(el)=>el.clientWidth')
 pick('media-add');assert gallery()==['bord.webp','soverom.webp'];pick('media-add','terrasse');assert gallery()==['bord.webp','soverom.webp','terrasse.webp'];pick('media-add','terrasse');assert len(gallery())==3
 act('media-promote','[data-index="1"]');assert cover()=='soverom.webp' and gallery()==['bord.webp','stue.webp','terrasse.webp'];assert pg.locator('.fp-summary-cover img').get_attribute('src').endswith('soverom.webp')
 pg.evaluate('''()=>{const grip=document.querySelector('[data-fp-gallery-drag="2"]'),first=document.querySelector('[data-fp-gallery-index="0"]'),dt=new DataTransfer(),x=first.getBoundingClientRect().left+1;grip.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));first.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x}));first.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x}));}''');assert gallery()==['terrasse.webp','bord.webp','stue.webp']
 act('media-move','[data-index="0"][data-step="1"]');assert gallery()==['bord.webp','terrasse.webp','stue.webp'];act('media-remove','[data-index="2"]');assert gallery()==['bord.webp','terrasse.webp']
 act('media-remove-cover');assert cover()=='bord.webp' and gallery()==['terrasse.webp'];pick('media-cover','stue');assert cover()=='stue.webp' and gallery()==['terrasse.webp'];pick('media-cover','terrasse');assert cover()=='terrasse.webp' and gallery()==['stue.webp']
 for mode in ('cancel','error','success'):
  pg.evaluate(f'importMode={json.dumps(mode)}');act('media-import');pg.wait_for_function("!document.querySelector('[data-fp-save]').disabled")
  if mode!='success':assert gallery()==['stue.webp'],mode
 assert gallery()==['stue.webp','lampe.webp','stol.webp'];assert pg.evaluate('importCalls')==[{'entity':{'kind':'furniture','id':package_id}}]*3;assert 'ødelagt.jpg' in pg.evaluate('notes.at(-1).m');assert pg.locator('.fp-unified-top [data-fp-dirty]').inner_text()=='Ulagrede endringer'
 for width in (1500,1200,1040):
  pg.set_viewport_size({'width':width,'height':940});pg.wait_for_timeout(50);assert pg.locator('#host').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),width
 pg.set_viewport_size({'width':1500,'height':940});pg.screenshot(path=os.getenv('WSET_MEDIA_SCREENSHOT','/tmp/wset102-media.png'))
 pg.evaluate('failSave=true');pg.locator('[data-fp-save]').click();pg.wait_for_function("!document.querySelector('[data-fp-save]').disabled");assert gallery()==['stue.webp','lampe.webp','stol.webp'];pg.evaluate('failSave=false');pg.locator('[data-fp-save]').click();pg.wait_for_function("document.querySelector('.fp-unified-top [data-fp-dirty]').textContent==='Lagret i prosjekt'")
 saved=pg.evaluate('project.site.furnitureCatalog.packages[0]');assert saved['media']=={'cover':'/assets/terrasse.webp','gallery':['/assets/stue.webp','/assets/lampe.webp','/assets/stol.webp']};assert saved['rooms'][0]['items'][0]['image']=='/assets/stue.webp' and saved['price']['amount']==12900
 act('back');act('edit-package');tab('media');assert cover()=='terrasse.webp' and gallery()==['stue.webp','lampe.webp','stol.webp'];act('back');act('new-package');tab('media');assert pg.locator('[data-fp-action=media-import]').is_disabled();pick('media-add','bord');assert cover()=='bord.webp' and gallery()==[];act('media-remove-cover');assert cover()=='';assert pg.locator('.fp-gallery-empty').is_visible();assert not errors,errors
 print('PASS: package-only images, visual picker and cancel, duplicates, cover promotion/replacement/removal, gallery drag and arrows, entity-scoped batch import, cancel/error/partial import, unsaved package handling, save failure/reopen, product image and price preserved, 3 widths. Real renderer/shared picker/catalog; simulated IPC and media transport.');b.close()
