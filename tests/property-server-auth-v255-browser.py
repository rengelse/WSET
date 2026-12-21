from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'; source=(ui/'app.js').read_text()
function=source[source.index(' let propertyFeedTabMemory='):source.index(' function renderSettingsWorkspace()',source.index(' let propertyFeedTabMemory='))]
helpers=source[source.index(' const settingsIcons='):source.index(' function overviewSetupChecks()')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1450,'height':1000});pg.set_default_timeout(5000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+ (ui/'style.css').read_text()+'</style><div class="settings-workspace"><div class="sw-main"><div data-property-feed-host></div><div data-manual-feed-host></div></div></div>')
 pg.evaluate('''()=>{window.calls=[];window.rows=[{code:'redsp',name:'RedSP',providerOrigin:'preset',providerPreset:'RedSP',url:'',urlConfigured:true,enabled:true,mode:'local',category:'New',area:'',authMode:'none',autoPrice:true,autoReducedBadge:false,reducedDays:30,intervalMinutes:1440}];window.settingsCategory='property-feeds';window.projectScope=()=>1;window.sameProject=()=>true;window.esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));window.integrationTask=null;window.integrationRegister=null;window.startServerIntegration=async()=>{window.integrationRegister={source:'server',web:'/home/example/www',at:'2026-12-12T10:00:00Z',count:0}};window.pollWorkspace=async()=>{};window.api={propertyUrlSources:async()=>structuredClone(rows),propertyRegisterStatus:async()=>({source:'unverified'}),propertyFeedServer:async x=>{calls.push(structuredClone(x));const server={requirements:{php:true},sources:rows.map(s=>({...s,sourceEnabled:s.enabled})),cron:{at:new Date().toISOString()}};if(x.action==='apply'){rows[0]={...rows[0],...x.settings,serverConfigured:true};server.sources=rows.map(s=>({...s,sourceEnabled:s.enabled}));return {source:structuredClone(rows[0]),server};}return server;}};}''')
 pg.evaluate('(async()=>{'+helpers+function+' await mountPropertyFeeds(document.querySelector("[data-property-feed-host]"));})()')
 pg.locator('[data-feed-tab=sync]').click();assert pg.locator('[data-feed-action=apply]').count()==0
 pg.locator('[data-feed-mode=server]').click();assert pg.locator('[data-feed-server-token]').count()==0;assert pg.get_by_text('Servertilgang',exact=True).is_visible();assert pg.locator('[data-feed-action=server-kit]').count()==0
 pg.locator('[data-feed-action=apply]').click();pg.wait_for_function("calls.some(x=>x.action==='apply')&&rows[0].mode==='server'");pg.get_by_text('Innstillinger overført og bekreftet på serveren.').wait_for();assert pg.get_by_text('Autentisert',exact=True).is_visible();assert pg.evaluate("!calls.some(x=>Object.hasOwn(x,'token'))")
 pg.locator('[data-feed-action=server-status]').click();pg.wait_for_function("calls.some(x=>x.action==='status')");pg.get_by_text('Serverstatus oppdatert.').wait_for()
 assert not errors,errors
 print('PASS: production feed UI uses automatic apply/status without token or private installation kit (mock IPC).');b.close()
