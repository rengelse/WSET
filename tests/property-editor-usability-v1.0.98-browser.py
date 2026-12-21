"""Actual property workspace renderer and delegated UI events, core-backed saves, mock IPC."""
from pathlib import Path
import os, json, subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
site={'defaultLanguage':'no','languages':[{'code':'no','name':'Norsk'},{'code':'en','name':'Engelsk'},{'code':'es','name':'Spansk'},{'code':'de','name':'Tysk','enabled':False}]}
node="""import {readFileSync} from 'node:fs';import {applyPropertyDraftCommand} from './tests/legacy-reference/property-drafts.mjs';const {site,command}=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(applyPropertyDraftCommand(site,command)));"""
def change(site,command):return json.loads(subprocess.check_output(['node','--input-type=module','-e',node],cwd=root,input=json.dumps({'site':site,'command':command}),text=True))
photos=[{'file':f'{i:08x}-abcd-1234-abcd-123456789abc.webp','name':f'photo-{i}.jpg','width':800,'height':600,'role':'photo' if i<3 else 'floorplan'} for i in range(1,4)]
site=change(site,{'action':'property-draft:save','data':{'type':'Custom villa','town':'Rojales','price':'449000','currency':'EUR','price_freq':'sale','features':'Terrasse\nGarage','desc':{'no':'Originaltekst','en':'English'},'photos':photos}})
site=change(site,{'action':'property-draft:save','data':{'type':'Apartment','town':'Alicante','price':'200000','currency':'EUR'}})
first,second=[r['id'] for r in site['propertyDrafts']['items']]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1500,'height':940}); errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<body class="area-properties"><main id="pm-workspace" class="pm-workspace" style="height:100vh"></main></body>');pg.add_style_tag(content=(ui/'style.css').read_text());pg.evaluate((ui/'property-drafts.js').read_text());pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text());pg.expose_function('coreSave',change)
 pg.evaluate('''async site=>{window.site=site;window.notes=[];window.saveReject=false;const cfg={site:()=>window.site,onDirty:()=>{},changeDraft:async command=>{if(window.saveReject)throw Error('Lagring feilet');window.site=await coreSave(window.site,command);return {saved:true,site:window.site}}};await cbpmPropertyManager.init({propertyLocalCatalog:async()=>({records:[],files:[],errors:[],page:1,total:0,pages:1,allTotal:0})},(m)=>notes.push(m),()=>window.site,()=>{},cfg);}''',site)
 pg.locator('[data-property-mode=drafts]').click();pg.locator('[data-pd-open]').select_option(first)
 assert 'Rojales' in pg.locator('[data-pd-open] option:checked').inner_text() and '449' in pg.locator('[data-pd-open] option:checked').inner_text()
 assert pg.locator('[data-pd-field=type]').get_attribute('list')=='pd-list-type';pg.locator('[data-pd-field=type]').fill('My special villa');pg.locator('[data-pd-field=currency]').fill('cad');assert pg.locator('[data-pd-field=currency]').input_value()=='CAD'
 assert pg.locator('[data-pd-save-status]').inner_text()=='Ulagrede endringer'
 pg.locator('[data-pd-section=features]').click();assert pg.locator('.pd-feature-chip').count()==2;pg.locator('[data-pd-feature-toggle="0"]').click();assert pg.locator('.pd-feature-chip').count()==1
 pg.locator('#pd-feature-new').fill('Egen bod');pg.locator('#pd-feature-new').press('Enter');assert pg.locator('.pd-feature-chip').count()==2
 pg.locator('#pd-feature-new').fill('egen bod');pg.locator('[data-pd-feature-add]').click();assert pg.locator('.pd-feature-chip').count()==2
 pg.locator('[data-pd-feature-toggle="5"]').click();assert pg.locator('.pd-feature-chip').count()==3
 pg.locator('[data-pd-feature-toggle="1"]').click();pg.locator('[data-pd-expand=descriptions]').click();assert pg.locator('[data-pd-language-progress]').inner_text()=='2 av 3'
 pg.locator('[data-pd-section="desc:en"]').click();pg.locator('[data-pd-field="desc:en"]').fill('Updated English');assert pg.locator('[data-pd-section="desc:en"] [data-pd-desc-status]').inner_text()=='Manuelt redigert'
 pg.locator('[data-pd-section="desc:no"]').click();pg.locator('[data-pd-field="desc:no"]').fill('Endret original');assert pg.locator('[data-pd-section="desc:en"] [data-pd-desc-status]').inner_text()=='Utdatert'
 pg.locator('[data-pd-section=images]').click();assert pg.locator('.pd-photo').count()==3
 pg.locator('[data-pd-photo-drag="1"]').drag_to(pg.locator('[data-pd-photo-index="0"]'))
 assert pg.locator('.pd-photo strong').first.inner_text()=='photo-2.jpg',pg.locator('.pd-photo strong').all_inner_texts()
 assert pg.locator('.pd-photo').first.locator('.pd-main-photo').count()==1
 pg.locator('[data-pd-photo-move="2:-1"]').click();assert pg.locator('.pd-photo strong').nth(1).inner_text()=='photo-3.jpg'
 pg.evaluate('window.saveReject=true');pg.locator('[data-pd-save]').click();pg.wait_for_function("notes.includes('Lagring feilet')");assert pg.locator('[data-pd-save-status]').inner_text()=='Ulagrede endringer'
 pg.evaluate('window.saveReject=false');pg.locator('[data-pd-save]').click();pg.wait_for_function("document.querySelector('[data-pd-save-status]').textContent==='Lagret lokalt'")
 saved=pg.evaluate('site.propertyDrafts.items[0].data');assert saved['type']=='My special villa' and saved['currency']=='CAD' and saved['pool'] is True;assert saved['features']=='Garage\nEgen bod\nHavutsikt\nPrivat basseng';assert [x['name'] for x in saved['photos']]==['photo-2.jpg','photo-3.jpg','photo-1.jpg']
 pg.locator('[data-pd-open]').select_option(second);pg.locator('[data-pd-open]').select_option(first);assert pg.locator('[data-pd-field=type]').input_value()=='My special villa';pg.locator('[data-pd-section=features]').click();assert pg.locator('.pd-feature-chip').count()==4
 for w in (1500,1200,1040):
  pg.set_viewport_size({'width':w,'height':800});pg.wait_for_timeout(80);assert pg.locator('#pm-workspace').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),w
 pg.set_viewport_size({'width':1500,'height':940});pg.screenshot(path=os.getenv('WSET_SCREENSHOT','/tmp/wset98-features.png'))
 pg.locator('[data-property-mode=local]').click();assert pg.locator('[data-local-category=New]').is_visible();assert not errors,errors
 print('PASS: custom fields, feature chips and roundtrip, status and stale translations, actual drag/drop and keyboard arrows, failed save, reopen, responsive layout, Nybygg navigation (mock IPC, real core).');b.close()
