"""Real renderer + property manager + core saves; map messages and geocoder simulated."""
from pathlib import Path
import os, json, subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
node="""import {readFileSync} from 'node:fs';import {applyPropertyDraftCommand} from './tests/legacy-reference/property-drafts.mjs';const {site,command}=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(applyPropertyDraftCommand(site,command)));"""
def change(site,command):return json.loads(subprocess.check_output(['node','--input-type=module','-e',node],cwd=root,input=json.dumps({'site':site,'command':command}),text=True))
site={'defaultLanguage':'no','languages':[{'code':'no','name':'Norsk'}]}
site=change(site,{'action':'property-draft:save','data':{'type':'Villa','country':'Spain','pool':True,'features':'Terrasse','town':'Rojales','province':'Alicante','location_detail':'Original adresse','latitude':'38.1','longitude':'-0.7'}})
site=change(site,{'action':'property-draft:save','data':{'type':'Apartment','country':'Spain','pool':False,'features':'Garasje'}})
first,second=[r['id'] for r in site['propertyDrafts']['items']]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1500,'height':940});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.route('http://127.0.0.1:43210/**',lambda r:r.fulfill(status=200,content_type='text/html',body='<body><p>Simulert kart</p></body>'))
 pg.set_content('<body class="area-properties"><main id="pm-workspace" class="pm-workspace" style="height:100vh"></main></body>');pg.add_style_tag(content=(ui/'style.css').read_text());pg.evaluate((ui/'property-drafts.js').read_text());pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text());pg.expose_function('coreSave',change)
 pg.evaluate('''async site=>{window.site=site;window.notes=[];window.calls=[];window.jobs=[];const cfg={site:()=>site,onDirty:()=>{},previewBase:()=> 'http://127.0.0.1:43210',projectSession:()=> 'test-session',addressSearch:async req=>{calls.push(req);return [{index:0,label:'Calle Mar 12, Torrevieja',type:'portal'}]},addressSelect:async()=>({latitude:'37.970000',longitude:'-0.680000',location_detail:'Calle Mar 12',town:'Torrevieja',province:'Alicante',country:'Spain'}),addressReverse:req=>new Promise((resolve,reject)=>jobs.push({req,resolve,reject})),changeDraft:async command=>{window.site=await coreSave(window.site,command);site=window.site;return {saved:true,site:window.site}}};await cbpmPropertyManager.init({propertyLocalCatalog:async()=>({records:[],files:[],errors:[],page:1,total:0,pages:1,allTotal:0})},(m)=>notes.push(m),()=>window.site,()=>{},cfg);}''',site)
 pg.locator('[data-property-mode=drafts]').click();pg.locator('[data-pd-open]').select_option(first);pg.locator('[data-pd-section=features]').click()
 assert pg.locator('[data-pd-field=pool]').count()==0
 assert 'Basseng' in pg.locator('.pd-feature-chip').all_inner_texts()[-1]
 pg.locator('[data-pd-feature-toggle="14"]').click();pg.locator('[data-pd-feature-toggle="1"]').click();pg.locator('[data-pd-feature-toggle="2"]').click();pg.locator('[data-pd-feature-toggle="1"]').click()
 pg.locator('[data-pd-save]').click();pg.wait_for_function("document.querySelector('[data-pd-save-status]').textContent==='Lagret lokalt'");assert pg.evaluate('site.propertyDrafts.items[0].data.pool') is True
 pg.locator('[data-pd-feature-toggle="2"]').click();pg.locator('[data-pd-save]').click();pg.wait_for_function("document.querySelector('[data-pd-save-status]').textContent==='Lagret lokalt'");assert pg.evaluate('site.propertyDrafts.items[0].data.pool') is False
 pg.locator('[data-pd-section=location]').click();assert pg.locator('.pd-map').is_visible();assert not pg.locator('[data-pd-field=latitude]').is_visible();assert pg.locator('[data-pd-address-query]').is_visible()
 pg.locator('[data-pd-address-query]').fill('Calle Mar');pg.locator('[data-pd-address-search]').click();pg.locator('[data-pd-address-result="0"]').click();pg.wait_for_function("document.querySelector('[data-pd-field=town]').value==='Torrevieja'");assert pg.locator('[data-pd-field=location_detail]').input_value()=='Calle Mar 12';assert pg.locator('[data-pd-field=latitude]').input_value()=='37.970000'
 def pick(lat,lon,origin='http://127.0.0.1:43210',valid=True):
  pg.evaluate('''([lat,lon,origin,valid])=>window.dispatchEvent(new MessageEvent('message',{origin,source:valid?document.querySelector('.pd-map').contentWindow:window,data:{kind:'wset-draft-map-position',latitude:lat,longitude:lon}}))''',[lat,lon,origin,valid])
 pick('38.100000','-0.700000',valid=False);assert pg.evaluate('jobs.length')==0
 pick('38.100000','-0.700000');pg.wait_for_function('jobs.length===1');assert pg.locator('[data-pd-field=latitude]').input_value()=='38.100000'
 pick('38.200000','-0.710000');pg.evaluate("jobs[0].resolve({location_detail:'Utdatert adresse',town:'Wrong'})");pg.wait_for_function('jobs.length===2');assert pg.locator('[data-pd-field=town]').input_value()=='Torrevieja'
 pg.evaluate("jobs[1].resolve({location_detail:'Ny adresse 7',town:'Rojales',province:'Alicante',country:'Spain'})");pg.wait_for_function("document.querySelector('[data-pd-field=town]').value==='Rojales'");assert pg.locator('[data-pd-field=latitude]').input_value()=='38.200000'
 pick('38.300000','-0.720000');pg.wait_for_function('jobs.length===3');pg.evaluate('jobs[2].resolve(null)');pg.wait_for_function("document.querySelector('[data-pd-location-status]').textContent.includes('Ingen adresse')");assert pg.locator('[data-pd-field=location_detail]').input_value()=='Ny adresse 7';assert pg.locator('[data-pd-field=latitude]').input_value()=='38.300000'
 pick('38.400000','-0.730000');pg.wait_for_function('jobs.length===4');pg.evaluate("jobs[3].reject(Error('HTTP 503'))");pg.wait_for_function("document.querySelector('[data-pd-location-status]').textContent.includes('HTTP 503')");assert pg.locator('[data-pd-field=location_detail]').input_value()=='Ny adresse 7'
 pick('38.500000','-0.740000');pg.wait_for_function('jobs.length===5');pg.locator('[data-pd-field=location_detail]').fill('Manuell adresse');pg.evaluate("jobs[4].resolve({location_detail:'Skal ikke overskrive'})");pg.wait_for_function("!document.querySelector('[data-pd-address-search]').disabled");assert pg.locator('[data-pd-field=location_detail]').input_value()=='Manuell adresse'
 pg.locator('.pd-location-advanced summary').click();assert pg.locator('[data-pd-field=latitude]').is_visible();pg.locator('[data-pd-field=latitude]').fill('38.600000');pg.locator('[data-pd-field=longitude]').fill('-0.750000');pg.locator('[data-pd-field=longitude]').press('Tab');assert pg.evaluate('jobs.length')==5
 pg.locator('[data-pd-save]').click();pg.wait_for_function("document.querySelector('[data-pd-save-status]').textContent==='Lagret lokalt'");d=pg.evaluate('site.propertyDrafts.items[0].data');assert d['latitude']=='38.600000' and d['longitude']=='-0.750000' and d['location_detail']=='Manuell adresse' and d['pool'] is False,d
 pg.locator('[data-pd-open]').select_option(second);pg.locator('[data-pd-open]').select_option(first);pg.locator('[data-pd-section=location]').click();assert pg.locator('[data-pd-field=location_detail]').input_value()=='Manuell adresse'
 for w in (1500,1200,1040):
  pg.set_viewport_size({'width':w,'height':800});assert pg.locator('#pm-workspace').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),w
 assert not errors,errors
 print('PASS: existing pool flag, private/shared pool, removing final pool, map by default, forward selection, verified message source, latest map selection, null/error preservation, manual override, coordinates, save/reopen, 3 viewport sizes (mock provider/map/IPC, real core).');b.close()
