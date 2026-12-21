"""Contact v1.0.178: actual renderer/core commands, mocked IPC."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,re,os,subprocess,base64
root=Path(__file__).resolve().parents[1];ui=root/'designer/ui'
site=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {readFileSync} from 'node:fs';import {migrateProjectForDesigner} from './designer/core/project-migrations.mjs';console.log(JSON.stringify(migrateProjectForDesigner(JSON.parse(readFileSync('tests/fixtures/website-seed.json')))));"],cwd=root,text=True))
html=(ui/'index.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]+>','',html);html=re.sub(r'<script src="[^"]+" defer></script>','',html)
for css in ui.glob('*.css'):html=html.replace(f'<link rel="stylesheet" href="./{css.name}">','<style>'+css.read_text()+'</style>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1600,'height':1000});page.set_default_timeout(8000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 page.evaluate('''site=>{const store=new Map([['wset-tasks-v1:a',JSON.stringify([{text:'Kontroller kontaktinformasjon',done:true},{text:'Gjennomgå oversettelser',done:false}])]]);window.testStore=store;Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});window.calls=[];let active=null;const rows=[{id:'a',root:'C:/WSET/Projects/A',name:'Costa Blanca Property Management',readable:true,template:{name:'MAL-01 · Universal Media',templateVersion:'1.4.4-rc.28.3'},progress:{done:3,total:7,percent:43},lifecycle:{status:'development'},dashboard:{domain:'example.com'}},{id:'b',root:'C:/WSET/Projects/B',name:'Oversettelse',readable:true,template:{name:'MAL-11 · Coastal Air',templateVersion:'1.2.0'},progress:{done:2,total:7,percent:29},lifecycle:{status:'development'}}];const state=()=>active?({root:active.root,projectId:active.id,projectSession:active.id,site:{...structuredClone(site),websiteAnalytics:{enabled:true,realEstate:true,assistant:true,conversion:true},smartAssistant:{enabled:true},brand:{...site.brand,displayName:active.name}},previewBase:'http://127.0.0.1:43210',template:active.template,dirty:false,canUndo:false,canRedo:false,report:{ok:true,warnings:[],errors:[]}}):null;window.pendingRequest=null;window.cancelled=[];window.ops=[];window.cbpm={workspaceProjects:async()=>({items:rows.map(x=>({...x,publication:x.id==='a'?{lastPublication:'2026-11-27T11:10:00Z',latest:{kind:'website',outcome:'completed'}}:{}}))}),dashboardCovers:async()=>({}),moduleCatalog:async()=>({library:[{id:'smart-assistant',name:'Smart Assistant',scope:'website',configuration:'smartAssistant',presentation:{installed:true,state:'active',settings:{route:'assistant',kind:'legacy',icon:'chat'}},selectionValid:true,selection:{version:'2.0.0'}},{id:'website-analytics',name:'Website Analytics',scope:'hybrid',configuration:'websiteAnalytics',presentation:{installed:true,state:'active',settings:{route:'analytics',kind:'legacy',icon:'search'},workspaceTab:'analytics'},selectionValid:true,selection:{version:'1.4.0'}}]}),operationsList:async()=>({items:ops,closing:false}),operationCancel:async id=>{ops=ops.filter(x=>x.id!==id);return true;},operationResume:async()=>true,analyticsCached:async()=>({report:null}),analyticsStatus:async()=>({configured:true,enabled:true,selected:{version:'1.4.0'},origin:'https://example.com'}),analyticsSync:async(d,s,id)=>{pendingRequest=id;return new Promise((resolve,reject)=>{window.pendingReject=reject;});},analyticsCancel:async id=>{cancelled.push(id);pendingReject?.(Error('avbrutt'));return true;},state:async()=>state(),onExportProgress:()=>{},mediaList:async()=>[],recentProjects:async()=>window.startRecent?rows:[],dashboardList:async()=>({items:rows,issues:[],activeRoot:active?.root||'',dirty:false}),openRecent:async root=>{calls.push(['open',root]);if(window.cancelSwitch)return null;active=rows.find(x=>x.root===root);return state()},open:async()=>{calls.push(['open-folder']);return null},importEditableProject:async()=>{calls.push(['import']);return null},saveAs:async()=>{calls.push(['copy',active?.id]);return null},exportEditableProject:async kind=>{calls.push(['export',kind,active?.id]);return null},dashboardDelete:async(id)=>{calls.push(['delete',id]);rows.splice(rows.findIndex(p=>p.id===id),1);if(active?.id===id){active=null;return {closedActive:true,warnings:[]}}return {closedActive:false,warnings:[]}},propertyRemoteStatus:async()=>({connected:false}),propertyLocalCatalog:async()=>({records:[],files:[],errors:[],page:1,total:0,pages:1,allTotal:0}),templateTexts:async()=>[],health:async()=>({metrics:{pages:{active:9,total:9,hidden:0},properties:{count:0,files:0},languages:{active:11,total:10,translated:10},media:{count:40,total:40}},issues:Array.from({length:13},(_,i)=>({severity:i>10?'info':'warning',title:'Kontrollpunkt '+i,detail:'Eksempel på kontrollpunkt',area:i<2?'properties':i<10?'languages':i<12?'website':'settings'})),areas:[],languages:[],export:{status:'Ikke generert'},validity:{ok:true}}),updateStatus:async()=>{calls.push(['update']);return {current:'1.0.108',phase:'idle'}},workspaceStatus:async()=>{calls.push(['workspace']);return {root:'C:/WSET',paths:{},issues:[]}},translationStatus:async()=>{calls.push(['translation']);return {available:false,installed:false,model:'translategemma:4b'}}};const f=document.getElementById('site-preview');Object.defineProperty(f,'src',{set(v){window.previewUrl=v;queueMicrotask(()=>{f.dispatchEvent(new Event('load'));window.dispatchEvent(new MessageEvent('message',{origin:'http://127.0.0.1:43210',source:f.contentWindow,data:{kind:'wset-preview-ready',href:v}}))})},get(){return window.previewUrl||''}});}''',site)
 page.evaluate("window.startRecent="+str(os.environ.get("WSET_TEST_RECENT")=="1").lower())
 def core_change(site,command):
  return json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {readFileSync} from 'node:fs';import {applyEditorCommand} from './designer/core/editor-operations.mjs';const {site,command}=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(applyEditorCommand(site,command).site));"],input=json.dumps({'site':site,'command':command}),cwd=root,text=True))
 page.expose_function('coreChange',core_change)
 page.route('**/assets/test-*.svg',lambda route:route.fulfill(status=200,content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="240" height="100"><text x="120" y="47" text-anchor="middle" font-family="serif" font-size="38" fill="#a89050">CB</text><text x="120" y="70" text-anchor="middle" font-size="14" fill="#a89050">COSTA BLANCA</text></svg>'))
 page.evaluate("""()=>{const api=window.cbpm,originalOpen=api.openRecent,originalState=api.state,originalCatalog=api.moduleCatalog;let st=null;window.secret=false;window.smtpCalls=[];api.openRecent=async root=>{st=await originalOpen(root);return st;};api.state=async()=>st||originalState();api.change=async command=>{st={...st,site:await coreChange(st.site,command),dirty:true};return st;};api.save=async()=>{st={...st,dirty:false};return st;};api.mediaList=async()=>['light','dark','footer','favicon'].map(id=>({id,kind:'logo',src:'/assets/test-'+id+'.svg',paths:['/assets/test-'+id+'.svg'],originalName:id+'.svg',bytes:100,width:240,height:100,categories:['graphics']}));api.contactSecretStatus=async()=>({secureStorage:true,hasPassword:window.secret});api.contactSecretSave=async value=>{if(value!=='test-only-password')throw Error('bad test');window.secret=true;};api.contactSecretClear=async()=>{window.secret=false;};api.contactTest=async send=>{smtpCalls.push(send);return {sent:send};};api.moduleCatalog=async()=>{const c=await originalCatalog();return {...c,library:window.emptyCatalog?[]:[...c.library,{id:'arbitrary',name:'Independent Module',description:'Dynamic fixture',presentation:{installed:true,settings:{route:'module:arbitrary',kind:'universal',icon:'briefcase'}}}]};};}""")
 for name in ['workspace-kpi.js','app-i18n.js','property-drafts.js','property-manager.js','language-workspace.js','workspace.js','project-dashboard.js','template-gallery.js','application-updater.js','confirmation-dialog.js','operation-status.js','analytics-workspace.js','overview-tasks.js','module-management.js','app.js','translation-settings.js']:page.evaluate((ui/name).read_text())


 page.evaluate("document.dispatchEvent(new Event('DOMContentLoaded'))")
 page.locator('#utility-workspace [data-project-count]').wait_for()
 page.locator('#utility-workspace [data-project-count]').click()
 modal=page.locator('#project-library-dialog');modal.wait_for();modal.locator('.pdash-card').first.get_by_role('button',name='Velg prosjekt',exact=True).click();modal.wait_for(state='hidden')
 page.locator('[data-area=settings]').click();host=page.locator('#settings-workspace');host.locator('[data-sw-category=identity]').wait_for()
 def category(name):host.locator('.sw-nav [data-sw-category='+name+']').click()
 page.evaluate("""()=>{window.liveCalls=[];window.repairCalls=[];window.serverFixture={connected:true,busy:false,profileId:'p1',profiles:[{id:'p1',name:'Domene test',protocol:'sftp',remoteRoot:'/account/uploads',accountRoot:'/account',webRoot:'public_html'}]};cbpm.serverStatus=async()=>{if(window.serverUnavailable)throw Error('status offline');return structuredClone(window.serverFixture);};cbpm.contactLiveStatus=async()=>({origin:'https://example.com',report:window.report||null,server:{connected:true,busy:false,profileId:'p1',profiles:[{id:'p1',name:'Domene test',remoteRoot:'/account'}]},webRoot:'public_html'});cbpm.contactLiveTest=async send=>{liveCalls.push(send);return window.report={state:send?'form-accepted':'endpoint-ready',reference:send?'WSET-TEST':null,at:new Date().toISOString()};};cbpm.contactRepair=async input=>{repairCalls.push(input);window.report=null;return {started:true,installed:true};};}""")
 category('form');host.locator('[data-sw-action=contact-repair]').wait_for();page.wait_for_function("!document.querySelector('[data-sw-action=contact-repair]').disabled")
 host.locator('[data-sw-action=contact-provider-domene]').click();page.wait_for_function("document.querySelector('[data-field=\"smtp.host\"]').value==='mail1.no1.essentialhosting.net'")
 assert host.locator('[data-field="smtp.port"]').input_value()=='587';assert host.locator('[data-field="smtp.encryption"]').input_value()=='starttls'
 host.locator('[data-contact-password]').fill('test-only-password');host.locator('[data-sw-action=contact-password-save]').click();page.wait_for_function("window.secret && document.querySelector('[data-contact-password-status]').textContent.includes('lagret kryptert')")
 # Local tests work in demo mode with unsaved settings; no project save or mode switch.
 assert host.locator('[data-field=mode]').input_value()=='demo'
 assert page.evaluate('async()=> (await cbpm.state()).dirty')
 host.locator('[data-sw-action=contact-test]').click();page.wait_for_function('smtpCalls.length===1')
 host.locator('[data-sw-action=contact-test-send]').click();page.wait_for_function('smtpCalls.length===2')
 assert page.evaluate('smtpCalls')==[False,True]
 assert page.evaluate('async()=> (await cbpm.state()).dirty')
 host.locator('[data-field=mode]').select_option('smtp');page.wait_for_function("document.querySelector('[data-field=mode]').value==='smtp'")
 page.locator('#save-btn').click();page.wait_for_function("document.querySelector('#save-btn').disabled")
 host.locator('[data-sw-action=contact-live-test]').click();page.wait_for_function("liveCalls.length===1 && document.querySelector('[data-contact-live-status]').textContent.includes('e-post ikke testet')")
 host.locator('[data-sw-action=contact-live-send]').click();page.wait_for_function("liveCalls.length===2 && document.querySelector('[data-contact-live-status]').textContent.includes('WSET-TEST')")
 assert page.evaluate('liveCalls')==[False,True]
 page.wait_for_function("!document.querySelector('[data-sw-action=contact-repair]').disabled")
 assert host.locator('[data-contact-account]').input_value()=='/account';assert host.locator('[data-contact-web]').input_value()=='public_html'
 host.locator('[data-sw-action=contact-repair]').click();page.wait_for_function("repairCalls.length===1 && document.querySelector('[data-contact-live-status]').textContent.includes('Ikke verifisert')")
 assert page.evaluate('repairCalls[0]')=={'profileId':'p1','accountRoot':'/account','webRoot':'public_html'}
 assert page.evaluate("async()=>!JSON.stringify((await cbpm.state()).site).includes('test-only-password')")
 # Approved four-card layout; check group order, original action hooks and responsive geometry.
 contact=host.locator('.sw-main[data-settings-category="form"]')
 assert contact.locator('.sw-contact-layout > .sw-group > h3').all_text_contents()==['1. Skjema og personvern','2. SMTP-innstillinger','3. Testing og verifisering','4. Installasjon på webhotellet']
 assert contact.locator('#sw-contact-company-email').get_attribute('readonly') is not None
 assert contact.locator('[data-contact-server-name]').get_attribute('readonly') is not None
 assert contact.locator('.sw-contact-help').get_attribute('open') is not None
 assert contact.locator('.sw-contact-test').count()==2
 assert sorted(contact.locator('[data-sw-action]').evaluate_all('(els)=>els.map(e=>e.dataset.swAction)'))==sorted(['contact-provider-domene','contact-password-save','contact-password-clear','contact-test','contact-test-send','contact-live-test','contact-live-send','contact-repair','contact-refresh'])
 for width in (1600,1200,1040,860):
  page.set_viewport_size({'width':width,'height':940});assert host.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),width
  assert contact.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),width
  assert contact.locator('.sw-contact-layout').evaluate('(el)=>[...el.querySelectorAll(".sw-group")].every(g=>g.scrollWidth<=g.clientWidth+1)'),width
 page.set_viewport_size({'width':1600,'height':1000})
 assert contact.locator('.sw-contact-test-grid').evaluate('(el)=>getComputedStyle(el).gridTemplateColumns.split(" ").length')==2
 if os.environ.get('WSET_CONTACT_SCREENSHOT'):
  page.set_viewport_size({'width':1600,'height':1500});host.evaluate('(el)=>el.scrollTop=0');page.wait_for_timeout(300);page.screenshot(path=os.environ['WSET_CONTACT_SCREENSHOT'])
  page.set_viewport_size({'width':1600,'height':1000})
 # State changes without leaving the page, no false disconnected status on busy or failed HTTPS verification.
 assert host.locator('[data-contact-account]').get_attribute('readonly') is not None
 assert host.locator('[data-contact-web]').is_disabled()
 page.evaluate("window.serverFixture.busy=true")
 page.wait_for_function("document.querySelector('[data-contact-server-status]').textContent.includes('Serveroperasjon pågår')")
 assert contact.locator('[data-contact-server-name]').input_value()=='Domene test · SFTP'
 assert contact.locator('[data-sw-action=contact-repair]').is_disabled()
 page.evaluate("window.serverFixture.busy=false;window.serverFixture.profiles[0].protocol='ftp'")
 page.wait_for_function("document.querySelector('[data-contact-server-status]').textContent.includes('krever SFTP')")
 assert contact.locator('[data-contact-server-name]').input_value()=='Domene test · FTP'
 assert contact.locator('[data-sw-action=contact-repair]').is_disabled()
 page.evaluate("window.serverFixture.profiles[0].protocol='sftp';delete window.serverFixture.profiles[0].accountRoot")
 page.wait_for_function("document.querySelector('[data-contact-server-status]').textContent.includes('Definer kontomappe')")
 assert contact.locator('[data-sw-action=contact-repair]').is_disabled()
 page.evaluate("window.serverFixture.profiles[0].accountRoot='/account';window.serverUnavailable=true")
 host.locator('[data-sw-action=contact-refresh]').click()
 page.wait_for_function("document.querySelector('[data-contact-server-name]').value==='Serverstatus utilgjengelig'")
 assert contact.locator('[data-sw-action=contact-repair]').is_disabled()
 page.evaluate("()=>{window.serverUnavailable=false;cbpm.contactLiveStatus=async()=>{throw Error('HTTPS report failed')};}")
 category('identity');category('form')
 page.wait_for_function("document.querySelector('[data-contact-live-status]').textContent.includes('Kunne ikke hente verifikasjonsstatus') && !document.querySelector('[data-sw-action=contact-repair]').disabled")
 page.evaluate("window.serverFixture.connected=false;window.serverFixture.profileId=null")
 page.wait_for_function("document.querySelector('[data-contact-server-name]').value==='Ikke tilkoblet'")
 assert contact.locator('[data-sw-action=contact-repair]').is_disabled()
 assert contact.locator('[data-contact-account]').input_value()==''
 page.evaluate("window.serverFixture.connected=true;window.serverFixture.profileId='p1'")
 page.wait_for_function("!document.querySelector('[data-sw-action=contact-repair]').disabled")
 for lang,title in [('en','1. Form and privacy'),('es','1. Formulario y privacidad'),('no','1. Skjema og personvern')]:
  page.evaluate('(lang)=>cbpmDesignerUi.setLanguage(lang)',lang);assert contact.locator('.sw-contact-layout > .sw-group > h3').first.inner_text()==title
 assert not errors,errors
 print('PASS: actual renderer and core settings commands; Domene preset, secure password (mock), local/live distinction, persisted status rendering, selected repair target, responsive widths. Network IPC mocked.');b.close()
