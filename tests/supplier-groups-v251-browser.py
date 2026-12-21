from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'; source=(ui/'app.js').read_text(); function=source[source.index(' let propertyFeedTabMemory='):source.index(' function renderSettingsWorkspace()',source.index(' let propertyFeedTabMemory='))]
helpers=source[source.index(' const settingsIcons='):source.index(' function overviewSetupChecks()')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1450,'height':1000});pg.set_default_timeout(5000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+ (ui/'style.css').read_text()+'</style><div class="settings-workspace" style="height:auto"><div class="sw-main"><h2>XML &amp; eiendomsfeeder</h2><div data-property-feed-host></div><div data-manual-feed-host>Lokalt XML-arkiv</div></div></div>')
 pg.evaluate('''()=>{window.calls=[];window.integrationTask=null;window.integrationRegister=null;window.startServerIntegration=async()=>{window.integrationRegister={source:'server'};};window.settingsCategory='property-feeds';window.projectScope=()=>1;window.sameProject=()=>true;window.esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const verified={source:'server',recovered:true,web:'/home/example/www',at:'2026-12-12T10:00:00Z',count:15};window.api={propertyUrlSources:async()=>[],propertyRegisterStatus:async()=>({source:'unverified'}),propertyRegisterReconnect:async()=>{calls.push('reconnect');return verified;},propertyRegisterVerify:async()=>{calls.push('verify');if(window.failVerify)throw Error('Serverprofilen er endret.');return verified;},propertyRegisterRepair:async()=>{calls.push('repair');return {...verified,created:0};}};}''')
 pg.evaluate('(async()=>{'+helpers+function+' window.mountFeedPage=mountPropertyFeeds; await mountPropertyFeeds(document.querySelector("[data-property-feed-host]"));})()')
 pg.locator('[data-feed-preset=RedSP]').wait_for()
 assert pg.locator('[data-feed-preset]').count()==2
 assert pg.locator('[data-feed-preset=Mediaelx]').count()==0
 assert pg.locator('[data-feed-action=new]').count()==0
 assert pg.locator('.wset-feed-category-heading').count()==0
 pg.locator('[data-feed-preset=HabiHub]').click()
 assert pg.locator('input[readonly]').nth(1).input_value()=='Nye boliger'
 assert pg.locator('[data-feed-field=category]').count()==0
 pg.evaluate("""async()=>{window.settingsCategory='property-feeds-resale';document.querySelector('[data-property-feed-host]').outerHTML='<div data-property-feed-host></div>';await window.mountFeedPage(document.querySelector('[data-property-feed-host]'));}""")
 pg.locator('[data-feed-preset=Mediaelx]').wait_for()
 assert pg.locator('[data-feed-preset]').count()==1
 assert pg.locator('[data-feed-preset=RedSP]').count()==0
 assert pg.locator('input[readonly]').nth(1).input_value()=='Brukte boliger'
 assert pg.locator('[data-feed-action=new]').count()==0
 pg.evaluate("""async()=>{const rows=[{code:'red',name:'RedSP',providerPreset:'RedSP',category:'all',enabled:true,mode:'manual',last:{at:'2026-12-13T12:00:00Z',count:15}},{code:'mls',name:'Mediaelx',providerPreset:'Mediaelx',category:'Existing',enabled:true,mode:'manual',last:{at:'2026-12-13T12:00:00Z',count:2}}];api.propertyUrlSources=async()=>rows;api.propertyUrlHistory=async()=>[{code:'archived-new',name:'Old new',category:'New',last:{at:'2026-12-13T12:00:00Z'}},{code:'archived-existing',name:'Old resale',category:'Existing',last:{at:'2026-12-13T12:00:00Z'}}];window.settingsCategory='property-feeds';document.querySelector('[data-property-feed-host]').outerHTML='<div data-property-feed-host></div>';await window.mountFeedPage(document.querySelector('[data-property-feed-host]'));}""")
 assert pg.locator('[data-feed-source=red]').count()==1
 assert pg.locator('[data-feed-preset=RedSP]').count()==0
 assert pg.locator('[data-feed-source=mls]').count()==0
 pg.locator('[data-feed-tab=sync]').click()
 assert pg.locator('[data-feed-sync-source] option').all_text_contents()==['Velg lagret leverandør','RedSP']
 pg.locator('[data-feed-tab=history]').click()
 assert pg.locator('[data-feed-history=source] option').all_text_contents()==['Alle leverandører','RedSP','Old new (slettet tilkobling)']
 pg.evaluate("""async()=>{window.settingsCategory='property-feeds-resale';document.querySelector('[data-property-feed-host]').outerHTML='<div data-property-feed-host></div>';await window.mountFeedPage(document.querySelector('[data-property-feed-host]'));}""")
 pg.locator('[data-feed-tab=sync]').click()
 assert pg.locator('[data-feed-sync-source] option').all_text_contents()==['Velg lagret leverandør','Mediaelx']
 pg.locator('[data-feed-tab=history]').click()
 assert pg.locator('[data-feed-history=source] option').all_text_contents()==['Alle leverandører','Mediaelx','Old resale (slettet tilkobling)']
 assert not errors,errors
 print('PASS: separate supplier settings pages with fixed categories and no add button');b.close()
