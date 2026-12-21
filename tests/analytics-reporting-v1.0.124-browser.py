"""Real Chromium DOM with mocked trusted host IPC; no live server data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];ui=root/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);page=b.new_page(viewport={'width':1280,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<style>'+(ui/'analytics-workspace.css').read_text()+'</style><main id="host"></main>');page.evaluate((ui/'analytics-workspace.js').read_text());page.evaluate('''()=>{
 const range={from:'2026-11-05',to:'2026-12-04'},synced='2026-12-04T14:00:00Z';
 const traffic={range,synced,report:{rows:[{day:range.to,metric:'visit_start',dimension:'total',value:'all',count:42},{day:range.to,metric:'page_view',dimension:'total',value:'all',count:0}]}};
 const estate={range,synced,report:{rows:[]},summary:{totals:{property_view:17,property_search:3,property_search_empty:0},emptySearchRate:0,breakdowns:[]}};
 const conversion={range,synced,report:{rows:[]},summary:{totals:{contact_click:2,contact_submission:0,contact_form_open:1,favorite_add:0,favorite_remove:0},breakdowns:[]}};
 const ai={range,synced,report:{rows:[]},summary:{turns:5,conversations:1}};
 const furniture={range,synced,report:{rows:[]},summary:{totals:{furniture_detail_view:0,furniture_enquiry_click:0}}};
 window.mode='ok';window.calls=[];window.cancelled=[];window.batch=(state)=>({range,state:state==='fresh'&&mode==='partial'?'partial':state,reports:{traffic:{state,snapshot:traffic},real_estate:{state:mode==='partial'?'stale':state,snapshot:estate,...(mode==='partial'?{error:'Offline'}:{})},conversion:{state,snapshot:conversion},smart_assistant:{state:mode==='partial'?'unavailable':state,snapshot:mode==='partial'?null:ai},furniture:{state:'disabled',snapshot:null}}});
 window.api={analyticsCached:async(d,s)=>{calls.push(['cached',d,s]);return batch('cached');},analyticsSync:async(d,s,id)=>{calls.push(['sync',d,s,id]);return batch('fresh');},analyticsStatus:async()=>({configured:true,selected:{version:'1.4.6'},enabled:true,origin:'https://example.com'}),analyticsCancel:async id=>cancelled.push(id)};
 window.project={site:{websiteAnalytics:{enabled:true,realEstate:true,conversion:true,assistant:true},smartAssistant:{enabled:true},sitePages:[]}};
 wsetAnalyticsWorkspace.mount(document.getElementById('host'),{api,project});
 }''')
 page.get_by_text('Alle aktive analyseområder oppdatert',exact=False).wait_for();assert page.locator('.wa-metrics strong').nth(0).inner_text()=='42';assert page.locator('.wa-metrics strong').nth(1).inner_text()=='0';assert page.get_by_text('2 kontaktklikk · 0 bekreftede innsendinger').is_visible();assert page.get_by_text('17 boligvisninger · 3 søk').is_visible();assert page.evaluate('calls.filter(c=>c[0]==="sync").every(c=>c[2]==="all")')
 page.evaluate('mode="partial"');page.get_by_role('button',name='Oppdater',exact=True).click();page.locator('[data-wa-overview-extra]').get_by_text('Utdatert – siste gyldige rapport · 2026-11-05',exact=False).wait_for();assert page.get_by_text('17 boligvisninger · 3 søk').is_visible();assert page.locator('[data-wa-overview-extra]').get_by_text('Ikke tilgjengelig',exact=False).is_visible();assert not page.get_by_text('Alle aktive analyseområder oppdatert',exact=False).is_visible();assert not page.get_by_role('button',name='Møbler & interiør').count()
 page.get_by_role('button',name='Henvendelser',exact=True).click();page.get_by_text('Bekreftede skjemainnsendinger',exact=True).wait_for();assert page.locator('.wa-metrics strong').nth(0).inner_text()=='0';page.get_by_role('combobox',name='Periode').select_option('7');page.wait_for_function('calls.some(c=>c[0]==="sync"&&c[1]===7&&c[2]==="all")');page.evaluate('wsetAnalyticsWorkspace.unmount()');assert not errors,errors;b.close()
 print('PASS: actual Chromium dashboard: all-scope IPC, true zero, missing/stale scope, conversion overview, disabled scope, period selection and navigation (mocked IPC).')
