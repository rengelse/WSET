"""Real furniture renderer, real catalog normalization; translation service and IPC mocked."""
from pathlib import Path
import os, json, subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
site={'defaultLanguage':'no','languages':[{'code':'no','name':'Norsk'},{'code':'en','name':'English'},{'code':'es','name':'Español'},{'code':'de','name':'Deutsch','enabled':False}],'team':[]}
node="""import {readFileSync} from 'node:fs';import {applyFurnitureCommand} from './designer/core/furniture-catalog.mjs';const {site,command}=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(applyFurnitureCommand(site,command)));"""
def change(site,command):return json.loads(subprocess.check_output(['node','--input-type=module','-e',node],cwd=root,input=json.dumps({'site':site,'command':command}),text=True))
site=change(site,{'action':'furniture:supplier:save','supplier':{'id':'supplier-test','name':'Costa Home Design'}})
site=change(site,{'action':'furniture:package:save','package':{'slug':'coastal-living','title':{'no':'Coastal Living','en':'Existing title'},'summary':{'no':'Komplett møbelpakke'},'description':{'no':'Lys og tidløs innredning.'},'supplierId':'supplier-test','category':'complete','price':{'kind':'fixed','amount':12900},'bedrooms':3,'highlights':[{'text':{'no':'Terrasse'}},{'text':{'no':'Stue','en':'Living room'}}],'rooms':[{'title':{'no':'Stue'},'items':[{'label':{'no':'Sofa'},'quantity':1,'unitPrice':700,'description':{'no':'Lys sofa'}}]},{'title':{'no':'Soverom'},'items':[{'label':{'no':'Seng'},'quantity':2}]}],'options':[{'text':{'no':'Blått stoff'}}],'delivery':{'description':{'no':'Montering inkludert'}},'faq':[{'question':{'no':'Leveres den?'},'answer':{'no':'Ja'}}],'linkedProperties':['CB-001']}})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1500,'height':940});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept())
 pg.set_content('<body><main id="host" style="margin:0 0 0 180px; min-height:100vh"></main></body>');pg.add_style_tag(content=(ui/'style.css').read_text());pg.add_style_tag(content=(ui/'furniture-workspace.css').read_text());pg.evaluate((ui/'furniture-workspace.js').read_text());pg.expose_function('coreSave',change)
 pg.evaluate('''site=>{window.project={root:'/demo',projectSession:'abc',site,previewBase:''};window.notes=[];window.calls=[];window.failSave=false;window.failTranslate=false;window.mount=()=>wsetFurnitureWorkspace.mount(document.querySelector('#host'),{project,toast:(m)=>notes.push(m),api:{mediaList:async()=>[],translateContent:async x=>{calls.push(x);if(failTranslate)throw Error('Translation test error');return {text:x.target+': '+x.text}}},change:async cmd=>{if(failSave)return false;project.site=await coreSave(project.site,cmd);mount();return true;}});mount();}''',site)
 pg.evaluate("window.prefStore={};window.wsetPrefs={getItem:k=>prefStore[k]??null,setItem:(k,v)=>prefStore[k]=v}")
 pg.locator('[data-fp-action=edit-package]').click()
 def tab(k):pg.locator(f'[data-fp-tab={k}]').click()
 def locale(k):pg.locator(f'[data-fp-description-lang={k}]').click()
 def act(k):pg.locator(f'[data-fp-action={k}]').click()
 def finished():pg.wait_for_function("document.querySelector('.fp-translation p').textContent.includes('felt oversatt')")
 def save():
  pg.locator('[data-fp-save]').click();pg.wait_for_function("document.querySelector('.fp-unified-top [data-fp-dirty]').textContent==='Lagret i prosjekt'")
 def status(code):return pg.locator(f'[data-fp-description-lang={code}] small').inner_text()
 locale('en');assert 'ikke verifisert' in status('en')
 locale('no');act('translate-missing');finished();assert 'ikke verifisert' in status('en');assert status('es')=='Oversatt';assert pg.evaluate("calls.every(x=>x.target!=='de')")
 locale('en');assert pg.locator('[name=title]').input_value()=='Existing title';pg.locator('[name=description]').fill('Manual English description');assert 'ikke verifisert' in status('en')
 # Modify one source product. Only that field should be stale, in both target languages.
 locale('no');tab('contents');pg.locator('[data-item-label]').fill('Ny sofa');locale('en');assert '1 utdaterte' in status('en');assert '1 utdaterte' in status('es')
 pg.locator('.fp-language-details summary').click();assert 'Rom og produkter' in pg.locator('.fp-language-details').inner_text();assert '1 utdaterte' in pg.locator('.fp-language-details').inner_text();pg.screenshot(path=os.getenv('WSET_SCREENSHOT','/tmp/wset103-language.png'))
 pg.evaluate('calls=[]');act('translate-stale');finished();assert pg.evaluate("calls.length===2&&calls.every(x=>x.text==='Ny sofa')");assert pg.locator('[name=description]').input_value()=='Manual English description';assert 'utdaterte' not in status('en')
 # Reordering by identity does not invalidate translations.
 locale('no');tab('contents');act('add-product');pg.locator('[data-item-label]').last.fill('Lampe');locale('no');act('translate-missing');finished();save()
 # Save and reopen across a new renderer state, keeping prefs.
 act('back');pg.evaluate("wsetFurnitureWorkspace.unmount();project.projectSession='new-session';mount()")
 pg.locator('[data-fp-action=edit-package]').click();locale('es');assert status('es')=='Oversatt';assert 'ikke verifisert' in status('en');assert pg.locator('[data-fp-source]').input_value()=='no'
 # Changing source invalidates verified translations and is persisted only on save.
 pg.locator('[data-fp-source]').select_option('es');assert status('es')=='Original';assert 'utdaterte' in status('en');save();act('back');pg.locator('[data-fp-action=edit-package]').click();locale('es');assert pg.locator('[data-fp-source]').input_value()=='es'
 assert pg.evaluate("Object.keys(prefStore).length===1&&Object.keys(prefStore)[0].startsWith('wset-furniture-language-v1:')")
 assert not errors,errors
 print('PASS: missing-only preserves imported texts; individual stale nested fields; stale-only translation; manual edits preserved; local metadata reopened across renderer sessions; original language persistence; disabled target exclusion. Mock IPC, preference bridge and translation; real catalog core.');b.close()
