"""Actual generic module settings component in Chromium; simulated Electron IPC."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1200,'height':800}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<style>'+(ui/'style.css').read_text()+(ui/'module-management.css').read_text()+'</style><main id="host"></main>')
    page.evaluate((ui/'module-management.js').read_text())
    page.evaluate('''()=>{const id='new-website-display',ref={id,version:'1.0.0',checksum:'a'.repeat(64)},options=[{value:'one',label:'One'},{value:'two',label:'Two'},{value:'three',label:'Three'}];let cfg={enabled:true,settings:{mode:'one',allowed:['one','two'],label:'Sample',show:true}};window.calls=[];const api={moduleCatalog:async()=>({project:{id:'p',name:'Sample project'},library:[{id,name:'New website display',description:'New independent module',icon:'puzzle',scope:'universal',contractVersion:2,versions:[ref],selection:ref,selectionValid:true,integrationReady:true,presentation:{installed:true,state:cfg.enabled?'active':'inactive',settings:{route:'module:'+id,kind:'universal'}},projectConfig:cfg,settings:[{id:'mode',label:'Mode',type:'select',default:'one',options},{id:'allowed',label:'Allowed',type:'multi-select',default:['one'],options},{id:'label',label:'Label',type:'text',default:'Sample'},{id:'show',label:'Show',type:'boolean',default:true}]}],archived:[],items:[],issues:[]}),configureUniversalModule:async input=>{calls.push(structuredClone(input));cfg={enabled:input.enabled,settings:input.settings};}};window.wsetModuleManagement.mount(document.getElementById('host'),{api,toast:message=>{window.errorMessage=message},settingsModule:id});}''')
    page.locator('[data-mm-setting=mode]').wait_for()
    assert page.locator('[data-mm-setting=mode]').input_value()=='one'
    assert page.locator('[data-mm-setting=allowed] input:checked').count()==2
    page.locator('[data-mm-setting=mode]').select_option('three');page.locator('[data-mm-setting=allowed] input[value=one]').uncheck();page.locator('[data-mm-setting=allowed] input[value=three]').check();page.locator('[data-mm-setting=label]').fill('Changed');page.locator('[data-mm-setting=show]').uncheck()
    page.get_by_role('button',name='Bruk innstillinger').click();page.wait_for_function('calls.length===1 && !document.querySelector("[data-mm-action=configure-universal]").disabled')
    assert page.evaluate('calls[0].settings')=={'mode':'three','allowed':['two','three'],'label':'Changed','show':False}
    assert page.locator('[data-mm-setting=mode]').input_value()=='three';assert page.locator('[data-mm-setting=allowed] input:checked').count()==2
    page.locator('[data-mm-setting=allowed] [data-mm-multi=none]').click();page.get_by_role('button',name='Bruk innstillinger').click();page.wait_for_function('calls.length===2 && !document.querySelector("[data-mm-action=configure-universal]").disabled');assert page.evaluate('calls[1].settings.allowed')==[]
    assert not errors,errors
    print('PASS: actual generic module UI: select, multi-select, empty selection, text, boolean, typed IPC payload and re-render (simulated IPC).')
    browser.close()
