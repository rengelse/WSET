"""Browser acceptance using actual module collector and generated template home HTML.
Origin, API transport and browser storage are simulated; no server is contacted.
WSET_TEST_COOKIE_TEMPLATES is a JSON list of ZIP paths, WSET_TEST_ESTATE_ANALYTICS_ZIP is the module.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import subprocess,os,zipfile,json
root=Path(__file__).resolve().parents[1]
with zipfile.ZipFile(os.environ['WSET_TEST_ESTATE_ANALYTICS_ZIP']) as z: collector=z.read('modules/website-analytics/website/public/assets/analytics/collector.js').decode()
scripts=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import * as c from './designer/core/analytics-consent.mjs';console.log(JSON.stringify(c))"],cwd=root,text=True))
archives=json.loads(os.environ.get('WSET_TEST_COOKIE_TEMPLATES','[]'))
render="import {loadSiteProject} from './src/lib/site-project.mjs';import {renderDynamicSite} from './src/lib/dynamic-site.mjs';const site=loadSiteProject();site.smartAssistant={...site.smartAssistant,enabled:false};console.log(renderDynamicSite({site,locale:'no',page:'home'}).html);"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844});page.route('**/*',lambda route:route.abort());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 setup='''({collector,consent,html,style,initial,only=false,lang='no'})=>{document.documentElement.lang=lang;document.head.innerHTML='<meta name="wset-analytics-page" content="home"><style></style>';document.querySelector('style').textContent=style;document.body.innerHTML=html;const key='wset-analytics-consent-v2';const local=new Map(initial?[[key,JSON.stringify(initial)]]:[]),session=new Map();const storage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});const loc={protocol:'https:',origin:'https://analytics.example'};window.events=[];window.sessions=()=>session.size;window.readChoice=()=>JSON.parse(local.get(key)||'null');let listeners=[];window.remoteChoice=v=>{if(v===null)local.delete(key);else local.set(key,JSON.stringify({choice:v,at:Date.now()}));for(const f of listeners)f({key});};window.reloadConsent=()=>{listeners=[];document.body.innerHTML=html;const w={location:loc,addEventListener:(n,f)=>{if(n==='storage')listeners.push(f);}};w.self=w;w.top=w;const fakeFetch=async(url,options)=>{events.push(JSON.parse(options.body));return {ok:true}};const cr={randomUUID:()=>String(Math.random())};if(!only)new Function('window','document','location','sessionStorage','fetch','crypto','globalThis',collector)(w,document,loc,storage(session),fakeFetch,cr,{crypto:cr});else {document.head.innerHTML='<meta name="wset-cookie-settings-only" content="1">';}const run=()=>new Function('window','document','localStorage','location','fetch','crypto','globalThis',consent)(w,document,storage(local),loc,fakeFetch,cr,{crypto:cr});run();run();};reloadConsent();}'''
 for archive in archives:
  with TemporaryDirectory() as tmp:
   with zipfile.ZipFile(archive) as z:z.extractall(tmp)
   html=subprocess.check_output(['node','--input-type=module','-e',render],cwd=tmp,text=True)
   style=(Path(tmp)/'public/styles.css').read_text()+(Path(tmp)/'public/designer-sections.css').read_text()
  page.set_content('<html><head></head><body></body></html>');page.evaluate(setup,dict(collector=collector,consent=scripts['estateConsentScript'],html=html,style=style,initial=None))
  panel=page.locator('#wset-cookie-consent');settings=page.locator('footer #wset-cookie-settings');assert settings.count()==1,archive;assert panel.count()==1;assert panel.is_visible();assert page.evaluate('events.length')==0;assert page.evaluate('sessions()')==0
  for width in (390,1280):
   page.set_viewport_size({'width':width,'height':844});r=panel.bounding_box();assert r['x']>=0 and r['x']+r['width']<=width+1,archive
  panel.get_by_role('button',name='Avvis valgfrie',exact=True).click();assert not panel.is_visible();assert page.evaluate('events.length')==0;assert page.evaluate('readChoice().choice')=='no';page.evaluate('reloadConsent()');assert not panel.is_visible();assert page.evaluate('events.length')==0
  settings.click();assert panel.is_visible();assert not panel.get_by_role('checkbox').is_checked();panel.get_by_role('checkbox').check();panel.get_by_role('button',name='Lagre valg').click();assert not panel.is_visible();assert page.evaluate('events.length')==2
  page.evaluate("remoteChoice('no')");assert page.evaluate('sessions()')==0;assert not panel.is_visible();settings.click();assert not panel.get_by_role('checkbox').is_checked();panel.get_by_role('button',name='Godta alle').click();assert page.evaluate('readChoice().choice')=='yes';page.evaluate('remoteChoice(null)');assert panel.is_visible();assert page.evaluate('sessions()')==0
  print('PASS',Path(archive).name,flush=True)
 # Expired decision requires a fresh choice; settings-only PHP shell does not send traffic.
 page.set_content('<html><head></head><body></body></html>');page.evaluate(setup,dict(collector=collector,consent=scripts['estateConsentScript'],html='<footer>Footer</footer>',style='',initial={'choice':'yes','at':1},only=True));assert page.locator('#wset-cookie-consent').is_visible();page.get_by_role('button',name='Godta alle').click();assert page.evaluate('events.length')==0;assert not page.locator('#wset-cookie-consent').is_visible();assert page.evaluate('readChoice().choice')=='yes';assert not errors,errors
 b.close()
 print('PASS: expired choice, settings-only dynamic shell and no analytics events without a collector.',flush=True)
