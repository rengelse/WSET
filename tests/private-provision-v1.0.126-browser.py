"""Actual module workspace renderer; mock IPC only, no hosting connection."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1100,'height':800})
    page.set_content('<main id="host"></main>')
    for css in ['style.css','module-management.css']:page.add_style_tag(path=str(root/css))
    page.add_script_tag(path=str(root/'module-management.js'))
    page.evaluate('''()=>{const id='independent-private-example',ref={id,version:'1.0.0',checksum:'a'.repeat(64)},ui={actions:[],panels:[{id:'a',title:'Generation',source:'generation',blocks:[{type:'messages',label:'Status'}]}]},privateProvisioning={secrets:[{id:'api_key',label:'API key'}],actions:[{id:'configure',label:'Configure'}]};const m={id,name:'Private module',description:'Test',icon:'puzzle',scope:'universal',contractVersion:2,selectionValid:true,integrationReady:true,selection:ref,versions:[ref],projectConfig:{enabled:true,settings:{}},settings:[],ui};let stored=false;window.calls=[];window.wsetModuleManagement.mount(document.querySelector('#host'),{api:{moduleCatalog:async()=>({library:[{...m,presentation:{installed:true,enabled:true,settings:{kind:'universal'},state:'active'}}],items:[],issues:[],project:{id:'p1',name:'Test project'}}),modulePanel:async()=>({ref,ui,reports:{},privateProvisioning}),modulePrivateProvision:async input=>{if(input.projectId!=='p1'||input.ref.checksum!==ref.checksum)throw Error('scope');window.calls.push({operation:input.operation,action:input.action,hasValue:Object.hasOwn(input,'value')});if(input.operation==='targets')return {origin:'https://site.example',profileId:'server',profiles:[{id:'server',name:'Test server',host:'host.example',remoteRoot:'/home/customer'}],webRoot:'www'};if(input.operation==='store'){if(input.value!=='TEST_BROWSER_ONLY')throw Error('test input mismatch');stored=true;}if(input.operation==='run')return {credentials:{api_key:stored},result:{configured:true}};return {credentials:{api_key:stored}};}},toast:()=>{},settingsModule:id})}''')
    page.locator('.mm-report[open]').wait_for()
    page.get_by_role('button',name='Hent serverprofil').click()
    secret=page.locator('.mm-private-provision input[type=password]')
    secret.wait_for();assert secret.get_attribute('data-mm-setting') is None
    secret.fill('TEST_BROWSER_ONLY');page.get_by_role('button',name='Lagre API key',exact=True).click()
    page.get_by_text('Lokal nøkkel lagret',exact=True).wait_for();assert secret.input_value()==''
    page.get_by_role('button',name='Configure',exact=True).click()
    page.get_by_text('configured: Ja',exact=True).wait_for()
    assert page.evaluate('window.calls').count({'operation':'run','action':'configure','hasValue':False})==1
    assert 'TEST_BROWSER_ONLY' not in page.locator('#host').inner_text()
    browser.close()
print('PASS: actual module renderer, separate masked field, local save, cleared input, explicit private action without secret in action request (mock IPC)')
