from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'; source=(ui/'app.js').read_text(); function=source[source.index(' let propertyFeedTabMemory='):source.index(' function renderSettingsWorkspace()',source.index(' let propertyFeedTabMemory='))]
helpers=source[source.index(' const settingsIcons='):source.index(' function overviewSetupChecks()')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1450,'height':1000});pg.set_default_timeout(5000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+ (ui/'style.css').read_text()+'</style><div class="settings-workspace" style="height:auto"><div class="sw-main"><h2>XML &amp; eiendomsfeeder</h2><div data-property-feed-host></div><div data-manual-feed-host>Lokalt XML-arkiv</div></div></div>')
 pg.evaluate('''()=>{window.calls=[];window.settingsCategory='property-feeds';window.projectScope=()=>1;window.sameProject=()=>true;window.esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const verified={source:'server',recovered:true,web:'/home/example/www',at:'2026-12-12T10:00:00Z',count:15};window.api={propertyUrlSources:async()=>[],propertyRegisterStatus:async()=>({source:'unverified'}),propertyRegisterReconnect:async()=>{calls.push('reconnect');return verified;},propertyRegisterVerify:async()=>{calls.push('verify');if(window.failVerify)throw Error('Serverprofilen er endret.');return verified;},propertyRegisterRepair:async()=>{calls.push('repair');return {...verified,created:0};}};}''')
 pg.evaluate('(async()=>{'+helpers+function+' await mountPropertyFeeds(document.querySelector("[data-property-feed-host]"));})()')
 assert pg.get_by_text('Status: Ikke verifisert i denne økten',exact=True).is_visible()
 pg.locator('[data-feed-action=register-reconnect]').click();pg.get_by_text('Status: Tilkoblet',exact=True).wait_for()
 pg.locator('[data-feed-action=register-verify]').click();pg.wait_for_function("calls.includes('verify')")
 pg.locator('[data-feed-action=register-repair]').click();pg.get_by_text('Ingen reparasjon nødvendig.',exact=True).wait_for()
 pg.evaluate('window.failVerify=true');pg.locator('[data-feed-action=register-verify]').click();pg.get_by_text('Serverprofilen er endret.',exact=True).wait_for()
 pg.evaluate('window.failVerify=false');pg.locator('[data-feed-action=register-verify]').click();pg.get_by_text('Status: Tilkoblet',exact=True).wait_for()
 for w in (1450,1100,800):
  pg.set_viewport_size({'width':w,'height':1000});assert pg.locator('[data-property-feed-host]').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),w
 pg.set_viewport_size({'width':1450,'height':1000});pg.locator('[data-property-feed-host] > .sw-group').first.screenshot(path=str(root/'qa-logs/v1.0.233/register-settings.png'))
 import base64
 assets={f'provider-logos/{name}.png':'data:image/png;base64,'+base64.b64encode((ui/'provider-logos'/f'{name}.png').read_bytes()).decode() for name in ['redsp','mediaelx','habihub']}
 pg.evaluate('(assets)=>document.querySelectorAll(".wset-feed-provider img, .wset-feed-detail img").forEach(i=>i.src=assets[i.getAttribute("src")])',assets)
 pg.locator('[data-property-feed-host]').screenshot(path=str(root/'qa-logs/v1.0.233/feed-settings.png'))
 assert not errors,errors
 print('PASS: actual settings renderer, mocked Electron IPC; recovery, verify, repair, failure and responsive layout.');b.close()
