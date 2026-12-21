# Optional Chromium test. The UI uses simulated IPC; language commands and catalogue data
# are evaluated by the actual Node core, not hand-written translation fixtures.
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,re,os,subprocess,zipfile
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
raw=(root/'tests/fixtures/website-seed.json').read_text()
if os.environ.get('WSET_PROJECT_ZIP'):
 with zipfile.ZipFile(os.environ['WSET_PROJECT_ZIP']) as z: raw=z.read('project/website.json').decode()
node="""import {readFileSync} from 'node:fs';import {migrateProjectForDesigner} from './designer/core/project-migrations.mjs';import {applyEditorCommand} from './designer/core/editor-operations.mjs';import {workspaceLanguageData} from './designer/core/language-workspace.mjs';const arg=JSON.parse(readFileSync(0,'utf8'));const site=arg.command?applyEditorCommand(arg.site,arg.command).site:migrateProjectForDesigner(arg.site);console.log(JSON.stringify({site,data:Object.fromEntries(site.languages.map(l=>[l.code,workspaceLanguageData(site,l.code)]))}));"""
def evaluate(site,command=None):return json.loads(subprocess.check_output(['node','--input-type=module','-e',node],input=json.dumps({'site':site,'command':command}),cwd=root,text=True))
current=evaluate(json.loads(raw));history=[];redo=[]
def mutation(command):
 global current
 history.append(current);redo.clear();current=evaluate(current['site'],command);return current

def undo():
 global current
 redo.append(current);current=history.pop();return current
html=(ui/'index.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]+>','',html);html=re.sub(r'<script src="[^"]+" defer></script>','',html);html=html.replace('<link rel="stylesheet" href="./style.css">','<style>'+(ui/'style.css').read_text()+'</style>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM') or '/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page(viewport={'width':1600,'height':950});pg.set_default_timeout(4000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.set_content(html)
 # Test harness uses data URIs only for bundled flags because about:blank has no file origin.
 import base64
 flag_data={x.stem:'data:image/svg+xml;base64,'+base64.b64encode(x.read_bytes()).decode() for x in (ui/'flags').glob('*.svg')}
 pg.evaluate('''flags=>{new MutationObserver(()=>{for(const img of document.querySelectorAll('img[src^="./flags/"]')){const key=img.getAttribute('src').split('/').pop().split('.')[0];if(flags[key])img.src=flags[key];}}).observe(document.body,{childList:true,subtree:true});}''',flag_data)
 pg.expose_function('coreChange',mutation);pg.expose_function('coreUndo',undo)
 pg.evaluate('''initial=>{const storage=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});let result=initial,opened=false,dirty=false;const state=()=>({root:'C:/Test/CBPM',site:result.site,previewBase:'http://127.0.0.1:43210',draftImageToken:'test-token',dirty,canUndo:true,canRedo:false,report:{ok:true,warnings:[],errors:[]}});window.cbpm={state:async()=>opened?state():null,onExportProgress:()=>{},recentProjects:async()=>[{root:state().root,name:state().site.brand.displayName}],openRecent:async()=>{opened=true;return state()},propertyDraftImages:async()=>[{file:'a1234567-abcd-1234-abcd-123456789abc.webp',name:'house.jpg',width:900,height:600,role:'photo'},{file:'b1234567-abcd-1234-abcd-123456789abc.webp',name:'plan.jpg',width:900,height:600,role:'photo'}],mediaList:async()=>[],propertyRemoteStatus:async()=>({connected:false}),propertyLocalCatalog:async()=>({records:[],files:[],errors:[],page:1,total:0,pages:1,allTotal:0}),templateTexts:async()=>[],assistantModuleStatus:async()=>null,health:async()=>({metrics:{pages:{active:7,total:8,hidden:1},properties:{count:0,files:0},languages:{active:11,total:10,translated:10},media:{count:0}},issues:[],areas:[],languages:[],export:{status:'Ikke generert'},validity:{ok:true}}),languageEntries:async code=>structuredClone(result.data[code]),change:async o=>{result=await coreChange(o);dirty=true;return state()},undo:async()=>{result=await coreUndo();return state()},save:async()=>{dirty=false;return state()},languageExport:async code=>{window.exported=code;return 'test.json'},languageImportSelect:async()=>({pack:{format:'cbpm-language-v1',locale:'nl',reference:{},messages:{'content.pages.home.title':'Import test'}},inspection:{ok:true,changed:1,added:0,ignored:0}})};const frame=document.getElementById('site-preview');Object.defineProperty(frame,'src',{set(v){window.previewUrl=v;queueMicrotask(()=>{frame.dispatchEvent(new Event('load'));window.dispatchEvent(new MessageEvent('message',{origin:state().previewBase,source:frame.contentWindow,data:{kind:'wset-preview-ready',href:v}}))})},get(){return window.previewUrl||''}});}''',current)
 for name in ['workspace-kpi.js','app-i18n.js','property-drafts.js','property-manager.js','language-workspace.js','app.js']:pg.evaluate((ui/name).read_text())
 pg.get_by_role('button',name='Fortsett redigering').wait_for(timeout=3000)
 pg.locator('#primary-navigation [data-area=library]').click();pg.locator('[data-sites-tab=library]').click();pg.locator('[data-library-root]').click();pg.locator('[data-sidebar-section=home-hero]').wait_for(timeout=3000)
 assert pg.locator('[data-area=xml]').count()==0
 pg.locator('[data-area=properties]').click();pg.locator('[data-property-mode=drafts]').click();assert pg.locator('.pm-main-tabs button').count()==3
 
 if os.environ.get('WSET_TEST_PHOTO'):
  pg.route(re.compile(r'http://127\.0\.0\.1:43210/__wset-draft-image/.*'),lambda route:route.fulfill(status=200,content_type='image/webp',body=Path(os.environ['WSET_TEST_PHOTO']).read_bytes()))
 pg.locator('[data-pd-field=type]').fill('Villa');pg.locator('[data-pd-field=price]').fill('449000');pg.locator('[data-pd-section=location]').click();pg.locator('[data-pd-field=town]').fill('Rojales');pg.locator('[data-pd-field=province]').fill('Alicante');pg.locator('[data-pd-section=rooms]').click();pg.locator('[data-pd-field=built]').fill('142');pg.locator('[data-pd-field=beds]').fill('3');pg.locator('[data-pd-field=baths]').fill('2');pg.locator('[data-pd-field=plot]').fill('450');pg.locator('[data-pd-expand=descriptions]').click();pg.locator('[data-pd-section="desc:no"]').click();pg.locator('[data-pd-field="desc:no"]').fill('En fin bolig.');pg.locator('[data-pd-section=basic]').click();assert pg.locator('[data-pd-field=type]').input_value()=='Villa';assert 'Villa i Rojales' in pg.locator('.pd-summary').inner_text();assert '449' in pg.locator('.pd-summary-price').inner_text()
 pg.locator('[data-pd-section=images]').click();pg.locator('[data-pd-import]').click();pg.locator('.pd-photo').nth(1).wait_for();assert pg.locator('.pd-photo').count()==2
 pg.locator('[data-pd-photo-main="1"]').click();assert pg.locator('.pd-photo strong').first.inner_text()=='plan.jpg';pg.locator('[data-pd-photo-role="0"]').select_option('floorplan');assert pg.locator('.pd-main-photo').count()==1;assert pg.locator('.pd-photo').nth(1).locator('.pd-main-photo').is_visible()
 pg.locator('[data-pd-photo-move="1:-1"]').click();assert pg.locator('.pd-photo strong').first.inner_text()=='house.jpg';pg.locator('[data-pd-photo-remove="1"]').click();assert pg.locator('.pd-photo').count()==1
 pg.locator('[data-pd-section=location]').click();pg.locator('.pd-location-advanced summary').click();pg.locator('[data-pd-field=latitude]').fill('38.1');pg.locator('[data-pd-field=longitude]').fill('-0.7');pg.route(re.compile(r'http://127\.0\.0\.1:43210/__wset-draft-map\?.*'),lambda route:route.fulfill(status=200,content_type='text/html',body='<button id="pick" onclick="parent.postMessage({kind:\'wset-draft-map-position\',latitude:\'38.123456\',longitude:\'-0.654321\'},\'*\')">Pick</button>'))
 pg.locator('.pd-map').wait_for();pg.evaluate("window.dispatchEvent(new MessageEvent('message',{origin:'http://127.0.0.1:43210',source:document.querySelector('.pd-map').contentWindow,data:{kind:'wset-draft-map-position',latitude:'38.123456',longitude:'-0.654321'}}))");assert pg.locator('[data-pd-field=latitude]').input_value()=='38.123456';assert pg.locator('[data-pd-field=longitude]').input_value()=='-0.654321'
 pg.evaluate("window.dispatchEvent(new MessageEvent('message',{origin:'http://127.0.0.1:43210',source:window,data:{kind:'wset-draft-map-position',latitude:'0',longitude:'0'}}))");assert pg.locator('[data-pd-field=latitude]').input_value()=='38.123456'
 pg.locator('[data-pd-section="desc:no"]').click();pg.locator('[data-pd-section="desc:en"]').click();assert pg.locator('.pd-reference').inner_text().endswith('En fin bolig.');pg.locator('[data-pd-field="desc:en"]').fill('A fine home.')
 pg.locator('.pd-toolbar [data-pd-preview]').click();assert pg.locator('.pd-preview-description').inner_text()=='En fin bolig.';pg.locator('[data-pd-preview-lang]').select_option('en');assert pg.locator('.pd-preview-description').inner_text()=='A fine home.';pg.locator('.pd-preview [data-pd-preview]').click()
 pg.locator('[data-pd-section=basic]').click();pg.locator('[data-property-mode=sources]').click();assert pg.locator('[data-pd-save]').is_visible()
 pg.locator('[data-pd-save]').click();pg.wait_for_function("document.querySelector('.pd-toolbar h2').textContent==='Rediger boligannonse'");assert len(current['site']['propertyDrafts']['items'])==1
 draft=current['site']['propertyDrafts']['items'][0];assert draft['data']['town']=='Rojales' and draft['data']['desc']['no']=='En fin bolig.';assert len(draft['data']['photos'])==1 and draft['data']['photos'][0]['name']=='house.jpg';assert draft['data']['latitude']=='38.123456'
 pg.locator('[data-property-mode=sources]').click();pg.locator('[data-import-category=New]').wait_for();pg.locator('[data-property-mode=local]').click();pg.locator('[data-local-category=New]').wait_for();pg.locator('[data-property-mode=drafts]').click();assert pg.locator('[data-pd-field=type]').input_value()=='Villa'
 pg.locator('[data-pd-new]').click();pg.locator('[data-pd-open]').select_option(draft['id']);assert pg.locator('[data-pd-field=price]').input_value()=='449000'
 for w in (1600,1200,1040):
  pg.set_viewport_size({'width':w,'height':950});pg.wait_for_timeout(80);assert pg.locator('#pm-workspace').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),w
 pg.set_viewport_size({'width':1600,'height':950});pg.wait_for_timeout(1200);pg.screenshot(path=os.environ.get('WSET_SCREENSHOT','/tmp/wset34-drafts.png'))
 pg.locator('[data-pd-section=publication]').click();pg.locator('[data-pd-prepare]').click();pg.wait_for_function("document.querySelector('.pd-summary-state').textContent==='Klargjort lokalt'");assert current['site']['propertyDrafts']['items'][0]['publication']['data']['price']=='449000'
 pg.locator('[data-area=website]').click();pg.locator('#preview-outer').wait_for();assert not errors,errors
 print('PASS: photo roles/order/removal, coordinate selection and source validation, multilingual preview, core-backed draft save/reopen, responsive layout and navigation (mock IPC/map).');b.close()
