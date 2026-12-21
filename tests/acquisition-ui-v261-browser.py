from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1];ui=root/'designer/ui';source=(ui/'app.js').read_text()
function=source[source.index(' let propertyFeedTabMemory='):source.index(' function renderSettingsWorkspace()',source.index(' let propertyFeedTabMemory='))]
helpers=source[source.index(' const settingsIcons='):source.index(' function overviewSetupChecks()')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1450,'height':1000});pg.set_default_timeout(5000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+ (ui/'style.css').read_text()+'</style><div class="settings-workspace"><div class="sw-main"><div data-property-feed-host></div><div data-manual-feed-host></div></div></div>')
 pg.evaluate('''()=>{window.calls=[];window.rows=[{code:'redsp',name:'RedSP',providerOrigin:'preset',providerPreset:'RedSP',url:'',urlConfigured:true,enabled:true,mode:'server',acquisitionMode:'server',category:'New',area:'',authMode:'none',autoPrice:true,autoReducedBadge:false,reducedDays:30,intervalMinutes:1440}];window.settingsCategory='property-feeds';window.projectScope=()=>1;window.sameProject=()=>true;window.tr=x=>x;window.esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));window.integrationTask=null;window.integrationRegister=null;window.startServerIntegration=async()=>{window.integrationRegister={source:'unverified',error:'Frakoblet'}};window.pollWorkspace=async()=>{};window.api={propertyUrlSources:async()=>structuredClone(rows),propertyRegisterStatus:async()=>({source:'unverified'}),propertyUrlSync:async x=>{calls.push({op:'sync',...x});if(!x.testOnly)throw Error('Webhotellet utilgjengelig');return {count:500,format:'redsp-4',testOnly:true}},propertyUrlSave:async x=>{calls.push({op:'save',...x});rows=[{...rows[0],...x,serverConfigured:true}];return structuredClone(rows[0])},propertyFeedServer:async x=>{calls.push({op:'server',...x});if(x.action==='status')return {sources:rows.map(y=>({...y,sourceEnabled:y.enabled,automaticFetch:y.acquisitionMode!=='manual'}))};throw Error('Webhotellet utilgjengelig');}};}''')
 pg.evaluate('(async()=>{'+helpers+function+' await mountPropertyFeeds(document.querySelector("[data-property-feed-host]"));})()')
 pg.locator('[data-feed-action=test]').click();pg.get_by_text('Lokal test og validering fullført: 500 boliger. Ingen filer endret. Testen klargjør ikke serverfeeden.',exact=True).wait_for()
 pg.locator('[data-feed-action=validate]').click();pg.get_by_text('Lokal test og validering fullført: 500 boliger. Ingen filer endret. Testen klargjør ikke serverfeeden.',exact=True).wait_for()
 assert pg.evaluate("calls.length===2&&calls.every(x=>x.op==='sync'&&x.testOnly===true)")
 pg.locator('[data-feed-tab=sync]').click()
 assert pg.locator('.wset-feed-modes .wset-feed-mode').count()==3
 for method in ['manual','local','server']:
  card=pg.locator('[data-feed-mode='+method+']');assert card.is_enabled();card.click();assert card.get_attribute('aria-pressed')=='true'
  assert pg.locator('[data-feed-field=intervalMinutes]').is_visible()==(method!='manual')
  assert pg.locator('[data-feed-action=import-file]').count()==(1 if method=='manual' else 0)
  pg.locator('[data-feed-action=save]').click();pg.get_by_text('Kilde lagret og bekreftet på server.',exact=True).wait_for();assert pg.evaluate('rows[0].acquisitionMode')==method;assert pg.evaluate('rows[0].mode')=='server';assert card.get_attribute('aria-pressed')=='true'
 pg.locator('[data-feed-action=fetch]').click();pg.get_by_text('Webhotellet utilgjengelig',exact=True).wait_for();assert pg.evaluate("calls.at(-1).op==='sync'&&calls.at(-1).testOnly===false")
 assert not errors,errors
 print('PASS: all three acquisition cards selectable and persisted; separate direct test/validation; same stylesheet (mock IPC).');b.close()
