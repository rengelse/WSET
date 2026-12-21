from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'; source=(ui/'app.js').read_text()
function=source[source.index(' let propertyFeedTabMemory='):source.index(' function renderSettingsWorkspace()',source.index(' let propertyFeedTabMemory='))]
helpers=source[source.index(' const settingsIcons='):source.index(' function overviewSetupChecks()')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1450,'height':1000});pg.set_default_timeout(5000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+ (ui/'style.css').read_text()+'</style><div class="settings-workspace" style="height:auto"><div class="sw-main"><h2>XML &amp; eiendomsfeeder</h2><div data-property-feed-host></div><div data-manual-feed-host>Lokalt XML-arkiv</div></div></div>')
 pg.evaluate('''()=>{window.calls=[];window.rows=[{code:'redsp',name:'RedSP',providerOrigin:'preset',providerPreset:'RedSP',url:'',urlConfigured:true,enabled:true,mode:'local',category:'all',area:'',authMode:'none',autoPrice:true,autoReducedBadge:false,reducedDays:30,intervalMinutes:60}];window.settingsCategory='property-feeds';window.projectScope=()=>1;window.sameProject=()=>true;window.esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));window.integrationTask=null;window.integrationRegister=null;window.startServerIntegration=async()=>{calls.push('auto');window.integrationRegister={source:'server',web:'/home/example/www',at:'2026-12-12T10:00:00Z',count:0}};window.api={propertyUrlSources:async()=>structuredClone(rows),propertyRegisterStatus:async()=>({source:'unverified'}),propertyUrlSave:async x=>{rows[0]={...rows[0],...x};return structuredClone(rows[0]);},propertyUrlSync:async x=>{calls.push(x);return {count:2,pending:2}},propertyUrlDelete:async x=>{calls.push('delete');rows=[];return {deleted:true}},propertyFeedServer:async()=>{calls.push('PHP');throw Error('Unexpected PHP')}};}''')
 pg.evaluate('(async()=>{'+helpers+function+' await mountPropertyFeeds(document.querySelector("[data-property-feed-host]"));})()')
 assert pg.locator('[data-feed-action^=register-]').count()==0
 assert pg.locator('[data-feed-menu]').count()==0
 assert pg.locator('.wset-feed-footer [data-feed-action=delete]').count()==1
 assert pg.locator('[data-feed-action=apply]').count()==0
 pg.locator('[data-feed-action=fetch]').click();pg.wait_for_function('calls.some(x=>x.code===\'redsp\'&&x.testOnly===false)');pg.get_by_text('Innhenting fullført:',exact=False).wait_for()
 pg.locator('[data-feed-tab=sync]').click();assert pg.locator('[data-feed-action=apply]').count()==0;assert pg.locator('[data-feed-server-token]').count()==0
 pg.locator('[data-feed-mode=server]').click();assert pg.locator('[data-feed-action=apply]').count()==1;assert pg.locator('[data-feed-server-token]').count()==1
 pg.locator('[data-feed-mode=local]').click();pg.locator('[data-feed-tab=incoming]').click();pg.locator('[data-feed-action=delete]').click();pg.wait_for_function('rows.length===0');pg.get_by_text('Tilkobling slettet.',exact=False).wait_for();assert pg.locator('[data-feed-action=delete]').count()==0
 assert pg.evaluate('!calls.includes("PHP")');assert not errors,errors
 print('PASS: feed panel production renderer with mocked IPC; automatic status, local fetching, server-only settings and deletion.')
 b.close()
