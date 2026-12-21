"""Actual WSET Smart Assistant settings, shared module layout, mocked IPC."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,re,os,subprocess,base64
root=Path(__file__).resolve().parents[1];ui=root/'designer/ui'
site=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {readFileSync} from 'node:fs';import {migrateProjectForDesigner} from './designer/core/project-migrations.mjs';console.log(JSON.stringify(migrateProjectForDesigner(JSON.parse(readFileSync('tests/fixtures/website-seed.json')))));"],cwd=root,text=True))
html=(ui/'index.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]+>','',html);html=re.sub(r'<script src="[^"]+" defer></script>','',html)
for css in ui.glob('*.css'):html=html.replace(f'<link rel="stylesheet" href="./{css.name}">','<style>'+css.read_text()+'</style>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1600,'height':1000});page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 page.evaluate('''site=>{const store=new Map([['wset-tasks-v1:a',JSON.stringify([{text:'Kontroller kontaktinformasjon',done:true},{text:'Gjennomgå oversettelser',done:false}])]]);window.testStore=store;Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});window.calls=[];let active=null;const rows=[{id:'a',root:'C:/WSET/Projects/A',name:'Costa Blanca Property Management',readable:true,template:{name:'MAL-01 · Universal Media',templateVersion:'1.4.4-rc.28.3'},progress:{done:3,total:7,percent:43},lifecycle:{status:'development'},dashboard:{domain:'example.com'}},{id:'b',root:'C:/WSET/Projects/B',name:'Oversettelse',readable:true,template:{name:'MAL-11 · Coastal Air',templateVersion:'1.2.0'},progress:{done:2,total:7,percent:29},lifecycle:{status:'development'}}];const state=()=>active?({root:active.root,projectId:active.id,projectSession:active.id,site:{...structuredClone(site),websiteAnalytics:{enabled:true,realEstate:true,assistant:true,conversion:true},smartAssistant:structuredClone(window.assistantTest),brand:{...site.brand,displayName:active.name}},previewBase:'http://127.0.0.1:43210',template:active.template,dirty:false,canUndo:false,canRedo:false,report:{ok:true,warnings:[],errors:[]}}):null;window.pendingRequest=null;window.cancelled=[];window.ops=[];window.cbpm={workspaceProjects:async()=>({items:rows.map(x=>({...x,publication:x.id==='a'?{lastPublication:'2026-11-27T11:10:00Z',latest:{kind:'website',outcome:'completed'}}:{}}))}),dashboardCovers:async()=>({}),moduleCatalog:async()=>({library:[{id:'smart-assistant',name:'Smart Assistant',scope:'website',configuration:'smartAssistant',presentation:{installed:true,state:'active',settings:{route:'assistant',kind:'legacy',icon:'chat'}},selectionValid:true,selection:{version:'2.0.0'}},{id:'website-analytics',name:'Website Analytics',scope:'hybrid',configuration:'websiteAnalytics',presentation:{installed:true,state:'active',settings:{route:'analytics',kind:'legacy',icon:'search'},workspaceTab:'analytics'},selectionValid:true,selection:{version:'1.4.0'}}]}),operationsList:async()=>({items:ops,closing:false}),operationCancel:async id=>{ops=ops.filter(x=>x.id!==id);return true;},operationResume:async()=>true,analyticsCached:async()=>({report:null}),analyticsStatus:async()=>({configured:true,enabled:true,selected:{version:'1.4.0'},origin:'https://example.com'}),analyticsSync:async(d,s,id)=>{pendingRequest=id;return new Promise((resolve,reject)=>{window.pendingReject=reject;});},analyticsCancel:async id=>{cancelled.push(id);pendingReject?.(Error('avbrutt'));return true;},state:async()=>state(),onExportProgress:()=>{},mediaList:async()=>[],recentProjects:async()=>window.startRecent?rows:[],dashboardList:async()=>({items:rows,issues:[],activeRoot:active?.root||'',dirty:false}),openRecent:async root=>{calls.push(['open',root]);if(window.cancelSwitch)return null;active=rows.find(x=>x.root===root);return state()},open:async()=>{calls.push(['open-folder']);return null},importEditableProject:async()=>{calls.push(['import']);return null},saveAs:async()=>{calls.push(['copy',active?.id]);return null},exportEditableProject:async kind=>{calls.push(['export',kind,active?.id]);return null},dashboardDelete:async(id)=>{calls.push(['delete',id]);rows.splice(rows.findIndex(p=>p.id===id),1);if(active?.id===id){active=null;return {closedActive:true,warnings:[]}}return {closedActive:false,warnings:[]}},propertyRemoteStatus:async()=>({connected:false}),propertyLocalCatalog:async()=>({records:[],files:[],errors:[],page:1,total:0,pages:1,allTotal:0}),templateTexts:async()=>[],health:async()=>({metrics:{pages:{active:9,total:9,hidden:0},properties:{count:0,files:0},languages:{active:11,total:10,translated:10},media:{count:40,total:40}},issues:Array.from({length:13},(_,i)=>({severity:i>10?'info':'warning',title:'Kontrollpunkt '+i,detail:'Eksempel på kontrollpunkt',area:i<2?'properties':i<10?'languages':i<12?'website':'settings'})),areas:[],languages:[],export:{status:'Ikke generert'},validity:{ok:true}}),updateStatus:async()=>{calls.push(['update']);return {current:'1.0.200',phase:'idle'}},workspaceStatus:async()=>{calls.push(['workspace']);return {root:'C:/WSET',paths:{},issues:[]}},translationStatus:async()=>{calls.push(['translation']);return {available:false,installed:false,model:'translategemma:4b'}}};const f=document.getElementById('site-preview');Object.defineProperty(f,'src',{set(v){window.previewUrl=v;queueMicrotask(()=>{f.dispatchEvent(new Event('load'));window.dispatchEvent(new MessageEvent('message',{origin:'http://127.0.0.1:43210',source:f.contentWindow,data:{kind:'wset-preview-ready',href:v}}))})},get(){return window.previewUrl||''}});}''',site)
 page.evaluate("""()=>{window.assistantTest={enabled:true,identity:{schema:'wset-assistant-identity-v1',profile:'alba',name:'Costa Alba',welcome:{no:'Hei {name}!'},shortcuts:{no:[{label:'Søk bolig',message:'Vis boliger'}]}}};}""")
 def core_change(args):
  return json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {readFileSync} from 'node:fs';import {applyEditorCommand} from './designer/core/editor-operations.mjs';const a=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(applyEditorCommand(a.site,a.command).site));"],input=json.dumps(args),cwd=root,text=True))
 page.expose_function('assistantCoreChange',core_change)
 page.evaluate("""()=>{cbpm.change=async command=>{const next=await assistantCoreChange({site:(await cbpm.state()).site,command});window.assistantTest=next.smartAssistant;return cbpm.state()};cbpm.save=async()=>{window.savedAssistant=structuredClone(window.assistantTest);return cbpm.state()};}""")
 page.evaluate("window.startRecent="+str(os.environ.get("WSET_TEST_RECENT")=="1").lower())
 page.evaluate("""()=>{const api=cbpm,original=api.moduleCatalog;window.deployCalls=[];api.moduleCatalog=async()=>{const c=await original(),ref={id:'example-module',version:'1.0.0',checksum:'a'.repeat(64)};return {...c,library:[...c.library.map(m=>({...m,description:m.id==='smart-assistant'?'Digital assistent for eiendomssøk og kundeveiledning.':'Fixture',serverDeployment:m.id==='smart-assistant',selection:{...m.selection,version:m.id==='smart-assistant'?'2.2.0':m.selection.version,id:m.id,checksum:'b'.repeat(64)},versions:[m.selection],presentation:{...m.presentation,enabled:true}})),{id:ref.id,name:'Example Module',scope:'universal',description:'Fixture',versions:[ref],selection:ref,selectionValid:true,serverDeployment:true,presentation:{installed:true,enabled:true,state:'active',settings:{route:'module:'+ref.id,kind:'universal',icon:'briefcase'}},settings:[],projectConfig:{enabled:true,settings:{}}}],archived:[],items:[],issues:[],project:{id:(await api.state())?.projectId||'a',name:'Costa Blanca Property Management'}}};api.assistantModuleStatus=async()=>({version:'2.2.0',experience:true});api.serverStatus=async()=>({connected:true,busy:false,profileId:'sftp-a',profiles:[{id:'sftp-a',name:'Testserver',host:'example.test',port:22,protocol:'sftp'}]});api.moduleDeployment=async input=>{deployCalls.push(input);return {verified:true,version:input.ref.version}};}""")
 for name in ['workspace-kpi.js','app-i18n.js','property-drafts.js','property-manager.js','language-workspace.js','workspace.js','project-dashboard.js','template-gallery.js','application-updater.js','confirmation-dialog.js','operation-status.js','analytics-workspace.js','overview-tasks.js','module-management.js','app.js','translation-settings.js']:page.evaluate((ui/name).read_text())


 page.evaluate("document.dispatchEvent(new Event('DOMContentLoaded'))")
 page.locator('#utility-workspace [data-project-count]').wait_for()
 page.locator('#utility-workspace [data-project-count]').click()
 modal=page.locator('#project-library-dialog');modal.wait_for();modal.locator('.pdash-card').first.get_by_role('button',name='Velg prosjekt',exact=True).click();modal.wait_for(state='hidden')
 page.locator('[data-area=settings]').click();host=page.locator('#settings-workspace');host.locator('[data-sw-category=identity]').wait_for()
 panel=host.locator('[data-mm-deployment]')
 host.locator('[data-sw-category=assistant]').click()
 assert host.locator('[data-assistant-tab]').count()==5
 assert host.locator('.sw-assistant-workspace > .mm-ws-header').count()==1
 assert 'Valgt versjon 2.2.0' in host.locator('.mm-ws-header').inner_text()
 assert host.locator('.mm-ws-status').inner_text()=='Aktiv'
 activation=host.locator('.sw-assistant-workspace > .mm-ws-activation')
 assert 'Aktiver på nettstedet' in activation.inner_text()
 assert 'Costa Blanca Property Management' in activation.inner_text()
 assert host.locator('[data-assistant-tab=general]').evaluate("el=>getComputedStyle(el).backgroundColor")=='rgb(233, 239, 251)'
 assert host.locator('.mm-localized-tabs').evaluate("el=>getComputedStyle(el).display")=='flex'
 activation.locator('input').uncheck()
 page.wait_for_function("window.assistantTest.enabled===false")
 host.get_by_text('Ikke aktiv',exact=True).wait_for()
 assert host.locator('[data-assistant-tab=shortcuts]').is_disabled()
 activation.locator('input').check()
 page.wait_for_function("window.assistantTest.enabled===true")
 host.locator('.mm-ws-status.mm-enabled').wait_for()
 assert host.locator('[data-assistant-tab=shortcuts]').is_enabled()

 assert host.locator('[data-field=name]').is_visible()
 assert host.locator('.sw-assistant-preview').is_visible()
 assert not host.locator('[data-field=welcome]').is_visible()
 assert not panel.is_visible()
 for tab,selector in [('conversation','[data-field=welcome]'),('shortcuts','[data-quick-index="0"]'),('functions','[data-command="assistant:runtime"]')]:
  host.locator('[data-assistant-tab='+tab+']').click();host.locator(selector).first.wait_for();assert host.locator('.sw-assistant-preview').is_visible();assert host.locator('[data-assistant-panel]:not([hidden])').count()==1;assert activation.is_visible();assert host.locator('[data-assistant-tab='+tab+']').evaluate("el=>getComputedStyle(el).backgroundColor")=='rgb(233, 239, 251)'
 host.locator('[data-assistant-tab=shortcuts]').click()
 host.locator('[data-quick-enabled="0"]').wait_for();assert host.locator('[data-quick-index]').count()==1
 host.locator('[data-sw-action=assistant-shortcut-suggestions]').click();d=page.locator('.sw-quick-dialog');d.wait_for();d.locator('[name=preset]').select_option('2');assert d.locator('[name=capability]').input_value()=='catalogue.compare';d.get_by_role('button',name='Legg til hurtigvalg').click();d.wait_for(state='hidden')
 assert host.locator('[data-quick-index="1"] strong').inner_text()=='Sammenlign boliger'
 assert 'Sammenlign boliger' in host.locator('.sw-assistant-preview').inner_text()
 host.locator('[data-shortcut-index="1"][data-shortcut-move="-1"]').click()
 host.locator('[data-assistant-tab=general]').click();page.wait_for_function("window.assistantTest.identity.shortcuts.no[0].label==='Sammenlign boliger'")
 assert host.locator('[data-field=name]').input_value()=='Costa Alba'
 host.locator('[data-assistant-tab=shortcuts]').click();host.locator('[data-quick-enabled="0"]').uncheck();assert 'Sammenlign boliger' not in host.locator('.sw-assistant-preview').inner_text()
 host.locator('[data-assistant-tab=general]').click();page.wait_for_function("window.assistantTest.identity.shortcuts.no[0].enabled===false")
 host.locator('[data-assistant-tab=functions]').click();host.locator('[data-field="catalogue.compare"]').uncheck();page.wait_for_function("window.assistantTest.runtimeCapabilities&&!window.assistantTest.runtimeCapabilities.includes('catalogue.compare')")
 host.locator('[data-assistant-tab=shortcuts]').click();assert host.locator('.sw-quick-blocked').count()==1
 host.locator('[data-sw-action=assistant-shortcut-new]').click();d.wait_for();d.locator('[name=label]').fill('Kontakt en megler');d.locator('[name=message]').fill('Jeg ønsker å komme i kontakt med en megler.');d.locator('[name=capability]').select_option('website.contact');d.get_by_role('button',name='Legg til hurtigvalg').click();d.wait_for(state='hidden');assert host.locator('[data-quick-index]').count()==3
 host.locator('[data-shortcut-edit="2"]').click();d.wait_for();d.locator('[name=label]').fill('Ikke lagret');d.get_by_role('button',name='Avbryt').click();d.wait_for(state='hidden');assert host.locator('[data-quick-index="2"] strong').inner_text()=='Kontakt en megler'
 host.locator('[data-shortcut-edit="2"]').click();d.wait_for();d.locator('[name=label]').fill('Kontakt megler');d.get_by_role('button',name='Bruk endringer').click();d.wait_for(state='hidden');assert 'Kontakt megler' in host.locator('.sw-assistant-preview').inner_text()
 # Drag reorder and keyboard-accessible buttons share the same ordering model.
 host.locator('[data-quick-drag="2"]').drag_to(host.locator('[data-quick-index="0"]'));assert host.locator('[data-quick-index="0"] strong').inner_text()=='Kontakt megler'
 host.locator('[data-assistant-tab=general]').click();page.wait_for_function("window.assistantTest.identity.shortcuts.no[0].label==='Kontakt megler'")
 host.locator('[data-assistant-tab=shortcuts]').click();host.locator('[data-sw-action=assistant-shortcut-new]').click();d.wait_for();d.locator('[name=label]').fill('Ufullstendig');d.get_by_role('button',name='Legg til hurtigvalg').click();assert d.is_visible();d.get_by_role('button',name='Avbryt').click();d.wait_for(state='hidden');assert host.locator('[data-quick-index]').count()==3
 host.locator('[data-shortcut-clear="1"]').click();assert host.locator('[data-quick-index]').count()==2
 host.locator('[data-assistant-tab=general]').click();page.wait_for_function("window.assistantTest.identity.shortcuts.no.length===2")
 host.locator('[data-assistant-tab=shortcuts]').click()
 # Site language remains independent from UI language. Fallback and hidden are preserved.
 locale=host.locator('#sw-assistant-locale');locale.select_option('en');assert host.locator('[data-quick-index]').count()==0
 host.locator('[data-sw-action=assistant-shortcut-suggestions]').click();d.wait_for();d.locator('[name=preset]').select_option('0');d.get_by_role('button',name='Legg til hurtigvalg').click();d.wait_for(state='hidden');assert host.locator('[data-quick-index="0"] strong').inner_text()=='Find my dream home'
 locale.select_option('no');page.wait_for_function("window.assistantTest.identity.shortcuts.en[0].label==='Find my dream home'");assert host.locator('[data-quick-index]').count()==2
 for i in range(6):
  host.locator('[data-sw-action=assistant-shortcut-new]').click();d.wait_for();d.locator('[name=label]').fill('Test '+str(i));d.locator('[name=message]').fill('Testmelding '+str(i));d.get_by_role('button',name='Legg til hurtigvalg').click();d.wait_for(state='hidden')
 assert host.locator('[data-quick-index]').count()==8;assert host.locator('[data-sw-action=assistant-shortcut-new]').is_disabled();assert host.locator('[data-sw-action=assistant-shortcut-suggestions]').is_disabled()
 for i in range(7,1,-1):host.locator('[data-shortcut-clear="'+str(i)+'"]').click()
 host.locator('[data-sw-action=assistant-save]').click();page.wait_for_function("window.savedAssistant?.identity.shortcuts.no.length===2")
 locale.select_option('en');host.locator('[data-field=shortcutMode]').select_option('hidden');page.wait_for_function("window.assistantTest.identity.shortcuts.en.length===0");assert host.locator('[data-quick-index]').count()==0;assert 'Find my dream home' not in host.locator('.sw-assistant-preview').inner_text()
 host.locator('[data-field=shortcutMode]').select_option('default');page.wait_for_function("!('en' in window.assistantTest.identity.shortcuts)");assert 'Kontakt megler' in host.locator('.sw-assistant-preview').inner_text()
 locale.select_option('no');assert host.locator('[data-quick-index]').count()==2
 page.evaluate("cbpmDesignerUi.setLanguage('en')");assert host.get_by_role('button',name='Create custom quick option').is_visible();assert host.locator('[data-quick-index="0"] strong').inner_text()=='Kontakt megler';page.evaluate("cbpmDesignerUi.setLanguage('no')")
 page.wait_for_timeout(3500);page.screenshot(path=os.environ.get('WSET_ASSISTANT_SHORTCUT_SCREENSHOT','/tmp/smart200-shortcuts.png'))
 for width in (1600,1366,1100):
  page.set_viewport_size({'width':width,'height':950});assert host.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),width
 host.locator('[data-assistant-tab=general]').click()
 for width in (1600,1366,1100):
  page.set_viewport_size({'width':width,'height':950});assert host.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),width
 page.set_viewport_size({'width':1600,'height':1000});page.wait_for_timeout(5500);page.screenshot(path=os.environ.get('WSET_ASSISTANT_SCREENSHOT','/tmp/smart197.png'))
 host.locator('[data-assistant-tab=server]').click();panel.wait_for();panel.get_by_role('button',name='Verifiser serverinstallasjon').click();panel.get_by_text('Serverfiler samsvarer med lokal versjon 2.2.0.').wait_for();assert page.evaluate('deployCalls.at(-1).id')=='smart-assistant';assert page.evaluate('deployCalls.at(-1).projectId')=='a'
 page.evaluate("()=>{cbpm.moduleDeployment=async i=>i.operation==='verify'?{recoveryRequired:true,ownershipFileCount:312,count:0,oldVersions:['2.2.0'],version:'2.2.0'}:{ownershipRecovered:true,verified:true,updated:false,version:'2.2.0'};}")
 panel.get_by_role('button',name='Verifiser serverinstallasjon').click();panel.get_by_text('Eksisterende nettsted samsvarer med lokal publiseringsbackup',exact=False).wait_for();panel.get_by_role('button',name='Installer / reparer modul').click();panel.get_by_text('Nettstedet er registrert.',exact=False).wait_for()
 page.evaluate("()=>{cbpm.moduleDeployment=async i=>{deployCalls.push(i);return {verified:true,version:i.ref.version}};}")
 host.locator('[data-sw-category="module:example-module"]').click();panel.wait_for();panel.get_by_role('button',name='Verifiser serverinstallasjon').click();panel.get_by_text('Serverfiler samsvarer med lokal versjon 1.0.0.').wait_for();assert page.evaluate('deployCalls.at(-1).id')=='example-module'
 host.locator('[data-sw-category=profile]').click();assert panel.count()==0
 assert not errors,errors
 print('PASS: five tabs, shared preview, real editor commands for presets/reordering, modal validation and cancel, drag reorder, live preview, website-language isolation, eight-option limit, save and mode switching, three viewport widths, project-bound deployment and universal module regression.');b.close()
