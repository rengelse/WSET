"""Actual WSET module renderer and signed release manifest, mocked IPC only."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, json, zipfile
root=Path(__file__).resolve().parents[1];ui=root/'designer/ui'
with zipfile.ZipFile(os.environ['WSET_SEO_MODULE_ARCHIVE']) as z:
    manifest=json.loads(z.read('modules/website-seo-search-visibility/module.json'))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1200,'height':850});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<html><head></head><body><main id="settings"></main></body></html>')
    for css in ui.glob('*.css'):page.add_style_tag(content=css.read_text())
    page.evaluate((ui/'module-management.js').read_text())
    page.evaluate('''m=>{const ref={id:m.id,version:m.version,checksum:'a'.repeat(64)};let cfg={enabled:true,settings:Object.fromEntries(m.settings.map(s=>[s.id,s.default]))};cfg.settings.origin='https://cb1.no';window.calls=[];window.errors=[];const api={moduleCatalog:async()=>({library:[{...m,scope:'universal',selectionValid:true,selection:ref,versions:[ref],presentation:{installed:true,state:cfg.enabled?'active':'inactive',settings:{route:'module:'+m.id}},projectConfig:cfg,normalizedSettings:cfg.settings}],archived:[],items:[],issues:[],project:{id:'fixture',name:'Costa Blanca 1'}}),configureUniversalModule:async input=>{calls.push(input);cfg={enabled:input.enabled,settings:input.settings};return null},modulePanel:async()=>({ref,ui:m.ui,privateProvisioning:m.privateProvisioning,reports:{}}),modulePrivateProvision:async()=>({origin:'https://cb1.no',profiles:[]})};wsetModuleManagement.mount(document.getElementById('settings'),{api,toast:m=>errors.push(m),settingsModule:m.id});}''',manifest)
    ws=page.locator('.mm-ws');ws.wait_for();assert ws.locator('.mm-ws-column').count()==2
    assert ws.locator('[data-mm-setting=origin]').get_attribute('type')=='hidden'
    assert ws.get_by_text('https://cb1.no',exact=True).is_visible()
    assert ws.locator('[data-mm-setting=mode]').get_attribute('role')=='switch'
    assert ws.locator('[data-mm-setting=mode]').is_checked()==False
    ws.locator('[data-mm-setting=mode]').check();ws.locator('[data-mm-setting=ai_search]').uncheck();ws.locator('[data-mm-setting=ai_training]').check();ws.locator('[data-mm-setting=automatic_submission]').check()
    assert ws.locator('[data-mm-setting=crawlers]').get_attribute('type')=='hidden'
    assert ws.get_by_text('Kontrollpanel og rapporter').count()==0
    assert ws.get_by_text('Legg til / endre tilkobling').count()==1
    ws.get_by_role('button',name='Bruk innstillinger').click();page.wait_for_function('calls.length===1')
    assert page.evaluate('calls[0].settings.mode')=='production'
    assert page.evaluate('calls[0].settings.ai_search')==False
    assert page.evaluate('calls[0].settings.ai_training')==True
    assert page.evaluate('calls[0].settings.automatic_submission')==True
    page.wait_for_function('!document.querySelector("[data-mm-action=configure-universal]").disabled')
    for width in [1200,850,660]:
        page.set_viewport_size({'width':width,'height':850});assert ws.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
    page.set_viewport_size({'width':1200,'height':850})
    ws.get_by_text('Legg til / endre tilkobling').click();ws.get_by_role('button',name='Hent serverprofil').wait_for();assert ws.get_by_text('Privat serveroppsett').is_visible()
    assert not errors,errors;assert not page.evaluate('window.errors')
    browser.close();print('PASS actual WSET module renderer: bound domain, typed switches, save, collapsed optional integration, responsive layout; simulated IPC.')
