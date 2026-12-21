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
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM') or '/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page(viewport={'width':1600,'height':950});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.set_content(html)
 # Test harness uses data URIs only for bundled flags because about:blank has no file origin.
 import base64
 flag_data={x.stem:'data:image/svg+xml;base64,'+base64.b64encode(x.read_bytes()).decode() for x in (ui/'flags').glob('*.svg')}
 pg.evaluate('''flags=>{new MutationObserver(()=>{for(const img of document.querySelectorAll('img[src^="./flags/"]')){const key=img.getAttribute('src').split('/').pop().split('.')[0];if(flags[key])img.src=flags[key];}}).observe(document.body,{childList:true,subtree:true});}''',flag_data)
 pg.expose_function('coreChange',mutation);pg.expose_function('coreUndo',undo)
 pg.evaluate('''initial=>{const storage=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});let result=initial,opened=false;const state=()=>({root:'C:/Test/CBPM',site:result.site,previewBase:'http://127.0.0.1:43210',dirty:true,canUndo:true,canRedo:false,report:{ok:true,warnings:[],errors:[]}});window.cbpm={state:async()=>opened?state():null,onExportProgress:()=>{},recentProjects:async()=>[{root:state().root,name:state().site.brand.displayName}],openRecent:async()=>{opened=true;return state()},mediaList:async()=>[],propertyRemoteStatus:async()=>({connected:false}),propertyLocalCatalog:async()=>({records:[],files:[],errors:[],page:1,total:0,pages:1,allTotal:0}),templateTexts:async()=>[],assistantModuleStatus:async()=>null,health:async()=>({metrics:{pages:{active:7,total:8,hidden:1},properties:{count:0,files:0},languages:{active:11,total:10,translated:10},media:{count:0}},issues:[],areas:[],languages:[],export:{status:'Ikke generert'},validity:{ok:true}}),languageEntries:async code=>structuredClone(result.data[code]),change:async o=>{result=await coreChange(o);return state()},undo:async()=>{result=await coreUndo();return state()},save:async()=>state(),languageExport:async code=>{window.exported=code;return 'test.json'},languageImportSelect:async()=>({pack:{format:'cbpm-language-v1',locale:'nl',reference:{},messages:{'content.pages.home.title':'Import test'}},inspection:{ok:true,changed:1,added:0,ignored:0}})};const frame=document.getElementById('site-preview');Object.defineProperty(frame,'src',{set(v){window.previewUrl=v;queueMicrotask(()=>{frame.dispatchEvent(new Event('load'));window.dispatchEvent(new MessageEvent('message',{origin:state().previewBase,source:frame.contentWindow,data:{kind:'wset-preview-ready',href:v}}))})},get(){return window.previewUrl||''}});}''',current)
 for name in ['workspace-kpi.js','app-i18n.js','property-drafts.js','property-manager.js','language-workspace.js','app.js']:pg.evaluate((ui/name).read_text())
 pg.get_by_role('button',name='Fortsett redigering').wait_for(timeout=3000)
 pg.locator('#primary-navigation [data-area=library]').click();pg.locator('[data-sites-tab=library]').click();pg.locator('[data-library-root]').click();pg.locator('[data-sidebar-section=home-hero]').wait_for(timeout=3000)
 pg.locator('#preview-lang').select_option('es');pg.locator('[data-area=languages]').click();pg.locator('.lw-translation-row').first.wait_for(timeout=5000);assert pg.locator('.lw-language-row').count()==len(current['site']['languages']);assert not pg.locator('#preview-outer').is_visible();assert not pg.locator('.workspace>.sidebar').is_visible();pg.wait_for_function("Array.from(document.querySelectorAll('.lw-flag')).every(img=>img.complete&&img.naturalWidth>0)");pg.screenshot(path=os.environ.get('WSET_INITIAL_SCREENSHOT','/tmp/wset32-language-initial.png'))
 pg.locator('[data-lw-target=nl]').click();assert pg.locator('#lw-target').input_value()=='nl';pg.locator('#lw-source').select_option('en');assert pg.locator('#lw-source').input_value()=='en';pg.locator('#lw-source').select_option('no');pg.locator('#lw-page').select_option('home');assert pg.locator('.lw-group[data-lw-group=home]').count()==1
 pg.locator('#lw-kind').select_option('pages');pg.locator('#lw-search').fill('title');pg.locator('.lw-translation-row').first.wait_for();assert pg.locator('.lw-translation-row').count()>=1
 field=pg.locator('.lw-translation-row textarea').first;key=field.get_attribute('data-lw-key');old=field.input_value();field.fill('RC32 UI test');pg.locator('#lw-search').click();pg.wait_for_function("document.querySelector('[data-lw-key=\"'+"+json.dumps(key)+"+'\"]').value==='RC32 UI test'")
 pg.locator('#save-btn').click();pg.wait_for_timeout(200);assert next(e['value'] for e in current['data']['nl']['entries'] if e['key']==key)=='RC32 UI test'
 pg.locator('#undo-btn').click();pg.wait_for_timeout(250);assert next(e['value'] for e in current['data']['nl']['entries'] if e['key']==key)==old
 pg.locator('[data-lw-settings=nl]').click();pg.locator('#lw-settings-dialog [name=name]').fill('Nederlands Test');pg.locator('#lw-settings-dialog button[value=save]').click();pg.locator('#lw-settings-dialog').wait_for(state='hidden');assert next(l['name'] for l in current['site']['languages'] if l['code']=='nl')=='Nederlands Test'
 pg.locator('[data-lw-settings=nl]').click();pg.locator('#lw-settings-dialog [data-lw-move="-1"]').click();pg.locator('#lw-settings-dialog').wait_for(state='hidden');pg.locator('[data-lw-target=nl]').wait_for();assert pg.locator('[data-lw-enabled=no]').is_disabled()
 pg.locator('[data-lw-mode=translations]').click();assert pg.locator('.lw-overview').count()==0;pg.once('dialog',lambda dialog:dialog.accept());pg.locator('[data-lw-action=import]').click();pg.wait_for_timeout(200);assert next(e['value'] for e in current['data']['nl']['entries'] if e['key']=='content.pages.home.title')=='Import test';pg.locator('[data-lw-action=export]').click();assert pg.evaluate('window.exported')=='nl';pg.locator('[data-lw-mode=overview]').click();pg.locator('#lw-page').select_option('all');pg.locator('#lw-kind').select_option('all');pg.locator('#lw-search').fill('');
 pg.locator('#lw-status').select_option('missing');assert pg.locator('.lw-translation-row').count()==len(current['data']['nl']['report']['missing']);pg.locator('#lw-status').select_option('all');
 pg.locator('[data-lw-row=nl]').drag_to(pg.locator('[data-lw-row=en]'),target_position={'x':10,'y':4});pg.wait_for_timeout(200);ordered=sorted(current['site']['languages'],key=lambda l:l['order']);assert [l['code'] for l in ordered].index('nl')<[l['code'] for l in ordered].index('en')
 for w in (1600,1200,1040):
  pg.set_viewport_size({'width':w,'height':950});pg.wait_for_timeout(80);assert pg.locator('#language-workspace').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),w
 pg.set_viewport_size({'width':1600,'height':950});pg.screenshot(path=os.environ.get('WSET_SCREENSHOT','/tmp/wset32-language.png'))
 pg.locator('[data-area=website]').click();pg.locator('#preview-outer').wait_for();assert pg.locator('#preview-lang').input_value()=='es';assert not errors,errors
 print('PASS: actual core-backed language catalog, reference/target selectors, filters, edits/save, undo, settings, move, export target, workspace navigation and three widths (mock IPC).');b.close()
