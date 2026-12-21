"""Actual WSET UI in Chromium, with controlled Electron IPC responses."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,re,os,subprocess,base64
root=Path(__file__).resolve().parents[1];ui=root/'designer/ui'
site=json.loads(Path(os.environ['WSET_HIERARCHY_SITE']).read_text())
html=(ui/'index.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]+>','',html);html=re.sub(r'<script src="[^"]+" defer></script>','',html)
for css in ui.glob('*.css'):html=html.replace(f'<link rel="stylesheet" href="./{css.name}">','<style>'+css.read_text()+'</style>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1600,'height':1000});page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 page.evaluate('''site=>{const store=new Map([['wset-tasks-v1:a',JSON.stringify([{text:'Kontroller kontaktinformasjon',done:true},{text:'Gjennomgå oversettelser',done:false}])]]);window.testStore=store;Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});window.calls=[];let active=null;const rows=[{id:'a',root:'C:/WSET/Projects/A',name:'Costa Blanca Property Management',readable:true,template:{name:'MAL-01 · Universal Media',templateVersion:'1.4.4-rc.28.3'},progress:{done:3,total:7,percent:43},lifecycle:{status:'development'},dashboard:{domain:'example.com'}},{id:'b',root:'C:/WSET/Projects/B',name:'Oversettelse',readable:true,template:{name:'MAL-11 · Coastal Air',templateVersion:'1.2.0'},progress:{done:2,total:7,percent:29},lifecycle:{status:'development'}}];const state=()=>active?({root:active.root,projectId:active.id,projectSession:active.id,site:{...structuredClone(site),websiteAnalytics:{enabled:true,realEstate:true,assistant:true,conversion:true},smartAssistant:{enabled:true},brand:{...site.brand,displayName:active.name}},previewBase:'http://127.0.0.1:43210',template:active.template,dirty:false,canUndo:false,canRedo:false,report:{ok:true,warnings:[],errors:[]}}):null;window.pendingRequest=null;window.cancelled=[];window.ops=[{id:'test-operation',label:'Synkroniserer statistikk',started:Date.now()-12000,cancellable:true}];window.cbpm={change:async(cmd,session)=>{calls.push(['change',cmd,session]);if(window.rejectChange)throw Error('Test refusal');const p=site.sitePages.find(x=>x.id===(cmd.pageId||cmd.id));if(cmd.action==='brand:update')site.brand[cmd.field]=cmd.value;else if(cmd.action==='page:update')p[cmd.field]=cmd.value;else if(cmd.action==='property-module:update'){site.propertyModules??={};site.propertyModules[cmd.id]??={};site.propertyModules[cmd.id][cmd.field]=cmd.value;site.propertyModules[cmd.id].visibilityExplicit=true;}else if(cmd.action==='section:update'){const sec=p.sections.find(x=>x.id===cmd.id);if(cmd.locale){sec[cmd.field]??={};sec[cmd.field][cmd.locale]=cmd.value}else sec[cmd.field]=cmd.value;}else if(cmd.action==='gallery:update'){const img=p.sections.find(x=>x.id===cmd.id).images[cmd.index];img[cmd.field][cmd.locale]=cmd.value;}else if(cmd.action==='section:move'){const idx=p.sections.findIndex(x=>x.id===cmd.id);const [s]=p.sections.splice(idx,1);p.sections.splice(idx+cmd.direction,0,s);}else if(cmd.action==='page:reorder'){const idx=site.sitePages.findIndex(x=>x.id===cmd.id);const [s]=site.sitePages.splice(idx,1);const dest=site.sitePages.findIndex(x=>x.id===(cmd.beforeId||cmd.afterId));site.sitePages.splice(dest+(cmd.afterId?1:0),0,s);}else throw Error('Unexpected command '+cmd.action);return state()},workspaceProjects:async()=>({items:rows.map(x=>({...x,publication:x.id==='a'?{lastPublication:'2026-11-27T11:10:00Z',latest:{kind:'website',outcome:'completed'}}:{}}))}),dashboardCovers:async()=>({}),moduleCatalog:async()=>({library:[{id:'smart-assistant',name:'Smart Assistant',scope:'website',configuration:'smartAssistant',presentation:{installed:true,state:'active',settings:{route:'assistant',kind:'legacy',icon:'chat'}},selectionValid:true,selection:{version:'2.0.0'}},{id:'website-analytics',name:'Website Analytics',scope:'hybrid',configuration:'websiteAnalytics',presentation:{installed:true,state:'active',settings:{route:'analytics',kind:'legacy',icon:'search'},workspaceTab:'analytics'},selectionValid:true,selection:{version:'1.4.0'}}]}),operationsList:async()=>({items:ops,closing:false}),operationCancel:async id=>{ops=ops.filter(x=>x.id!==id);return true;},operationResume:async()=>true,analyticsCached:async()=>({report:null}),analyticsStatus:async()=>({configured:true,enabled:true,selected:{version:'1.4.0'},origin:'https://example.com'}),analyticsSync:async(d,s,id)=>{pendingRequest=id;return new Promise((resolve,reject)=>{window.pendingReject=reject;});},analyticsCancel:async id=>{cancelled.push(id);pendingReject?.(Error('avbrutt'));return true;},state:async()=>state(),onExportProgress:()=>{},mediaList:async()=>[],recentProjects:async()=>window.startRecent?rows:[],dashboardList:async()=>({items:rows,issues:[],activeRoot:active?.root||'',dirty:false}),openRecent:async root=>{calls.push(['open',root]);if(window.cancelSwitch)return null;active=rows.find(x=>x.root===root);return state()},open:async()=>{calls.push(['open-folder']);return null},importEditableProject:async()=>{calls.push(['import']);return null},saveAs:async()=>{calls.push(['copy',active?.id]);return null},exportEditableProject:async kind=>{calls.push(['export',kind,active?.id]);return null},dashboardDelete:async(id)=>{calls.push(['delete',id]);rows.splice(rows.findIndex(p=>p.id===id),1);if(active?.id===id){active=null;return {closedActive:true,warnings:[]}}return {closedActive:false,warnings:[]}},propertyRemoteStatus:async()=>({connected:false}),propertyLocalCatalog:async()=>({records:[],files:[],errors:[],page:1,total:0,pages:1,allTotal:0}),templateTexts:async()=>[],health:async()=>({metrics:{pages:{active:9,total:9,hidden:0},properties:{count:0,files:0},languages:{active:11,total:10,translated:10},media:{count:40,total:40}},issues:Array.from({length:13},(_,i)=>({severity:i>10?'info':'warning',title:'Kontrollpunkt '+i,detail:'Eksempel på kontrollpunkt',area:i<2?'properties':i<10?'languages':i<12?'website':'settings'})),areas:[],languages:[],export:{status:'Ikke generert'},validity:{ok:true}}),updateStatus:async()=>{calls.push(['update']);return {current:'1.0.155',phase:'idle'}},workspaceStatus:async()=>{calls.push(['workspace']);return {root:'C:/WSET',paths:{},issues:[]}},translationStatus:async()=>{calls.push(['translation']);return {available:false,installed:false,model:'translategemma:4b'}}};const f=document.getElementById('site-preview');Object.defineProperty(f,'src',{set(v){window.previewUrl=v;queueMicrotask(()=>{f.dispatchEvent(new Event('load'));window.dispatchEvent(new MessageEvent('message',{origin:'http://127.0.0.1:43210',source:f.contentWindow,data:{kind:'wset-preview-ready',href:v}}))})},get(){return window.previewUrl||''}});}''',site)
 page.evaluate("window.startRecent="+str(os.environ.get("WSET_TEST_RECENT")=="1").lower())
 for name in ['workspace-kpi.js','app-i18n.js','property-drafts.js','property-manager.js','language-workspace.js','workspace.js','project-dashboard.js','template-gallery.js','application-updater.js','confirmation-dialog.js','operation-status.js','analytics-workspace.js','overview-tasks.js','module-management.js','app.js','translation-settings.js']:page.evaluate((ui/name).read_text())


 page.evaluate("document.dispatchEvent(new Event('DOMContentLoaded'))")
 page.locator('#utility-workspace [data-project-count]').wait_for()
 assert page.locator('#utility-workspace [data-sites-tab=overview]').get_attribute('aria-current')=='page'
 assert page.locator('#primary-navigation [data-area=library]').get_attribute('aria-current')=='page'
 assert page.locator('#preview-outer').is_hidden()
 assert not page.evaluate("calls.some(c=>c[0]==='open')")
 assert page.locator('#save-btn').is_disabled() and page.locator('#generate-btn').count()==0
 print('PASS: empty Overview startup, recent history '+str(os.environ.get('WSET_TEST_RECENT')=='1'))
 assert page.locator('#utility-workspace [data-sites-tab=library]').count()==0
 page.locator('#utility-workspace [data-project-count]').click()
 modal=page.locator('#project-library-dialog');modal.wait_for()
 cards=modal.locator('.pdash-card');cards.first.wait_for()
 first=cards.filter(has=page.get_by_role('heading',name='Costa Blanca Property Management',exact=True))
 first.get_by_role('button',name='Velg prosjekt',exact=True).click()
 page.locator('#overview-workspace').wait_for();modal.wait_for(state='hidden')
 assert page.locator('#overview-project-name').inner_text()=='Costa Blanca Property Management'
 page.locator('#health-dashboard').wait_for();assert page.locator('#overview-sites-header [data-sites-tab=library]').count()==0
 page.locator('#overview-sites-header [data-sites-tab=analytics]').wait_for()

 page.locator('#overview-workspace [data-resume]').click();page.locator('#preview-outer').wait_for()

 # All city groups are visible immediately after opening the overview.
 overview=page.locator('[data-page="areas"]');overview.click()
 area=page.locator('[data-tree-branch="page:areas"]');assert area.get_attribute('aria-expanded')=='true'
 assert page.locator('[data-tree-branch^="linked:page:area-"]').count()==15
 cities=[x for x in site['sitePages'] if x.get('editorParentId')=='areas']
 for city in cities:
  pid=city['id'];card=next(s for s in next(p for p in site['sitePages'] if p['id']=='areas')['sections'] if s.get('target')==pid)['id']
  branch=page.locator(f'[data-tree-branch="linked:page:{pid}"]')
  if branch.get_attribute('aria-expanded')=='false':branch.click()
  group=branch.locator('xpath=../..')
  assert group.locator(f'[data-sidebar-section="{card}"] .tree-section-title').inner_text()=='Områdekort'
  assert group.locator(f'[data-page="{pid}"] .page-name').inner_text()=='Områdeside'
  group.locator(f'[data-sidebar-section="{card}"]').click()
  page.wait_for_function("sid=>document.querySelector(`[data-sidebar-section='${sid}']`)?.getAttribute('aria-current')==='true'",arg=card)
  assert '/__designer-preview/no/areas/' in page.evaluate('window.previewUrl')
  assert page.locator('#inspector-body [data-field=target]').input_value()==pid
  group.locator(f'[data-page="{pid}"]').click()
  page.wait_for_function("pid=>window.previewUrl?.includes('/__designer-preview/no/'+pid+'/')",arg=pid)
  assert page.locator(f'[data-sidebar-section][data-section-page="{pid}"]').count()==7
  for sec in city['sections']:
   sid=sec['id'];assert page.locator(f'[data-sidebar-section="{sid}"]').count()==1
   assert page.locator(f'[data-toggle-section="{sid}"]').is_checked()==(sec.get('enabled') is not False)
  group.locator(f'[data-sidebar-section="{card}"]').click()
  page.wait_for_function("sid=>document.querySelector(`[data-sidebar-section='${sid}']`)?.getAttribute('aria-current')==='true'",arg=card)
  assert '/__designer-preview/no/areas/' in page.evaluate('window.previewUrl')
 print('PASS: all 15 area groups, independent cards and detail pages, 105 sections and reverse navigation')
 altea=page.locator('[data-tree-branch="linked:page:area-altea"]')
 if altea.get_attribute('aria-expanded')=='false':altea.click()
 assert page.locator('[data-tree-branch^="linked:page:area-"][aria-expanded=true]').count()==1
 page.locator('[data-page="area-altea"]').click()
 page.locator('[data-sidebar-section="area-altea-intro"]').click()
 page.locator('#inspector-body [data-field=text]').fill('Test av full Altea-side')
 page.locator('#inspector-body [data-field=text]').press('Tab')
 page.wait_for_function("calls.some(c=>c[0]==='change'&&c[1].pageId==='area-altea'&&c[1].id==='area-altea-intro'&&c[1].value==='Test av full Altea-side')")
 page.locator('[data-sidebar-section="area-altea-highlights"]').click()
 cap=page.locator('#inspector-body [data-field=caption]');assert cap.count()==3
 cap.first.fill('Redigert høydepunkt');cap.first.press('Tab')
 page.wait_for_function("calls.some(c=>c[0]==='change'&&c[1].action==='gallery:update'&&c[1].pageId==='area-altea'&&c[1].id==='area-altea-highlights'&&c[1].index===0&&c[1].value==='Redigert høydepunkt')")
 page.locator('[data-inspector-pane=images]').click();assert page.locator('#inspector-body [data-replace-ref]').count()==3
 page.locator('[data-sidebar-section="area-altea-hero"]').click();page.locator('[data-inspector-pane=images]').click();assert page.locator('#inspector-body [data-upload-media-target]').count()>0
 page.locator('[data-page="area-altea"]').click();page.locator('[data-inspector-pane=advanced]').click();assert page.locator('#inspector-body [data-field=seoTitle]').count()==1
 print('PASS: detail text, gallery caption, image controls and SEO use correct detail page')
 altea=page.locator('[data-tree-branch="linked:page:area-altea"]')
 if altea.get_attribute('aria-expanded')=='false':altea.click()
 assert page.locator('[data-tree-branch^="linked:page:area-"][aria-expanded=true]').count()==1
 page.locator('[data-page="area-altea"]').click()
 page.locator('[data-sidebar-section="area-altea-intro"]').click()
 page.screenshot(path=os.environ.get('WSET_AREA_SCREENSHOT','/tmp/w155-linked-area.png'))
 search=page.locator('#tree-search');search.fill('Calpe');assert page.locator('[data-page="area-calpe"]').is_visible();assert page.locator('[data-page="area-altea"]').count()==0
 page.locator('[data-page="area-calpe"]').click();search.fill('');assert page.locator('[data-page="area-calpe"]').is_visible()
 # Parent overview is still independently editable, same data and route.
 overview.click()
 if altea.get_attribute('aria-expanded')=='false':altea.click()
 page.locator('[data-sidebar-section="areas-altea"]').click();assert page.locator('#inspector-body [data-field=target]').input_value()=='area-altea'
 assert not page.evaluate("calls.some(c=>c[0]==='change'&&c[1].pageId==='areas')")
 # Rental hierarchy also remains accessible without template-specific logic.
 page.locator('[data-tree-branch="page:rental"]').click();assert page.locator('[data-page="booking-checkout"]').is_visible()
 page.locator('[data-page="booking-checkout"]').click();page.wait_for_function("window.previewUrl?.includes('/__designer-preview/no/booking-checkout/')")
 # UI chrome languages are independent of the website language.
 for language,overview_label,subpages_label in [('en','Overview','Subpages'),('es','Resumen','Subpáginas'),('no','Oversikt','Undersider')]:
  page.evaluate('language=>cbpmDesignerUi.setLanguage(language)',language)
  assert page.locator('[data-page=areas] .tree-overview-name').inner_text()==overview_label
  assert page.locator('.tree-subpage-heading').first.locator('span').first.inner_text()==subpages_label
  expected={'no':'Områdeside','en':'Area page','es':'Página de zona'}[language]
  assert page.locator('[data-page=area-altea] .page-name').inner_text()==expected
  assert page.locator('#preview-lang').input_value()=='no'
 assert not errors,errors
 print('PASS: search, overview access, rental hierarchy and NO/EN/ES editor labels; no browser errors');b.close()
