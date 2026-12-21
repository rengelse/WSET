"""Traffic presentation test with real report validation and controlled mock IPC (no live website)."""
from pathlib import Path
import json, subprocess, os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
fixtures=json.loads(subprocess.check_output(['node','--input-type=module','-e', '''import {validateReport} from './designer/core/analytics-report-client.mjs';
const ids=['unique_visitors','new_visitors','returning_visitors','identified_visits','returning_visits'];
function snapshot(previous,mode){const range=previous?{from:'2026-10-02',to:'2026-10-31'}:{from:'2026-11-01',to:'2026-11-30'},state=mode==='partial'&&!previous?'partial':'measured',values=previous?[2,1,2,6,5]:[3,3,2,18,15],population=state==='partial'?26:values[3];const raw={schema:mode==='legacy'?'wset-analytics-report-v1':'wset-analytics-report-v2',siteId:'test',...range,timezone:'UTC',generatedAt:'2026-12-01T08:00:00Z',rows:[{day:range.to,metric:'visit_start',dimension:'total',value:'all',count:population},{day:range.to,metric:'page_view',dimension:'total',value:'all',count:previous?30:197}]};if(mode!=='legacy'){raw.complete=true;raw.metrics=Object.fromEntries(ids.map((id,i)=>[id,mode==='missing'?{unit:'count',state:'unavailable',value:null}:{unit:'count',state,value:values[i],samples:values[3]}]));}return {range,report:validateReport(raw,{siteId:'test',...range})};}
console.log(JSON.stringify(Object.fromEntries(['measured','partial','missing','legacy'].map(m=>[m,[snapshot(false,m),snapshot(true,m)]]))));'''],cwd=root,text=True))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':1650,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<style>'+(ui/'style.css').read_text()+(ui/'analytics-workspace.css').read_text()+'</style><main id="host" style="padding:10px;background:#edf2f9"></main>');page.evaluate((ui/'analytics-workspace.js').read_text())
 page.evaluate('''fixtures=>{window.mode='measured';window.batch=(scope,state)=>{const snapshot=fixtures[mode][scope==='previous'?1:0];return {range:snapshot.range,state,reports:{traffic:{state,snapshot}}};};window.api={analyticsCached:async(d,s)=>batch(s,'cached'),analyticsSync:async(d,s)=>batch(s,'fresh'),analyticsStatus:async()=>({configured:true,selected:true,enabled:true,origin:'https://example.com'})};wsetAnalyticsWorkspace.mount(document.querySelector('#host'),{api,project:{site:{brand:{displayName:'Test'},websiteAnalytics:{enabled:true},sitePages:[]}},toast:()=>{}});}''',fixtures)
 def ready(): page.wait_for_function("!document.querySelector('[data-wa-refresh]').disabled",timeout=5000)
 def card(label): return page.locator('.wa-traffic-metrics .wa-kpi').filter(has=page.locator('small span[aria-label='+json.dumps(label)+']'))
 ready();page.get_by_role('button',name='Trafikk',exact=True).click();ready()
 assert page.locator('.wa-traffic-metrics .wa-kpi').count()==6
 for label,value in [('Unike besøkende','3'),('Nye besøkende','3'),('Tilbakevendende besøkende','2'),('Besøk (økter)','18'),('Sidevisninger','197'),('Sider per besøk','10,94')]:assert card(label).locator('strong').inner_text()==value,(label,value)
 assert '+50 %' in card('Unike besøkende').locator('.wa-kpi-delta').inner_text()
 assert '+200 %' in card('Nye besøkende').locator('.wa-kpi-delta').inner_text()
 assert card('Tilbakevendende besøkende').locator('.wa-kpi-delta').inner_text()=='Uendret'
 assert page.locator('.wa-traffic-metrics').evaluate('e=>new Set([...e.children].map(c=>c.offsetTop)).size')==1
 output=Path(os.environ.get('WSET_TEST_SCREENSHOTS','/tmp'));output.mkdir(parents=True,exist_ok=True);page.locator('.wa-traffic-metrics').screenshot(path=str(output/'WSET-v1.0.176-Trafikk-KPI.png'))
 page.locator('.wa-extension summary').click();assert page.locator('.wa-extension .wa-kpi').count()==4;assert '66,67 %' in page.locator('.wa-extension').inner_text();assert page.locator('.wa-extension').get_by_text('Fluktfrekvens',exact=True).is_visible()
 page.get_by_role('button',name='Forrige periode',exact=True).click();ready();assert page.locator('.wa-comparison tbody tr').count()==6
 for width in [1650,1280,1040,760,600]:
  page.set_viewport_size({'width':width,'height':900});assert page.locator('#host').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),width
 for mode in ['partial','missing','legacy']:
  page.evaluate('(m)=>window.mode=m',mode);page.get_by_role('button',name='Oppdater',exact=True).click();ready()
  assert page.locator('.wa-traffic-metrics .wa-kpi').count()==6
  for label in ['Unike besøkende','Nye besøkende','Tilbakevendende besøkende']:
   c=card(label);assert c.locator('.wa-kpi-delta').count()==0
   if mode=='partial':assert 'Delvis målt' in c.inner_text() and c.locator('strong').inner_text()!='—'
   else:assert c.locator('strong').inner_text()=='—'
  if mode=='partial':assert 'Delvis målt' in page.locator('.wa-comparison').inner_text();assert card('Besøk (økter)').locator('strong').inner_text()=='26'
 page.evaluate('wsetAnalyticsWorkspace.unmount()');assert not errors,errors;b.close()
 print('PASS: six traffic cards, measured/partial/unavailable/legacy, comparison, extended stats, five viewport widths, no JavaScript errors (validated mock IPC).')
