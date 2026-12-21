"""Real module UI, simulated authorized IPC; never stores or sends a real secret."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1100,'height':800})
    page.set_content('<main id="host"></main>')
    for css in ['style.css','module-management.css']:page.add_style_tag(path=str(root/css))
    page.add_script_tag(path=str(root/'module-management.js'))
    page.evaluate('''()=>{const id='new-http-module',ref={id,version:'1.0.0',checksum:'a'.repeat(64)},ui={actions:[{id:'read',label:'Hent måling',http:{url:'https://reports.example.com/metrics',auth:'bearer',metrics:[{key:'count',path:['count']}]}}],panels:[{id:'report',title:'Rapport',source:'action:read',blocks:[{type:'metric',key:'count',label:'Antall'}]}]};let stored=false,done=false;const response=()=>({ref,ui,credentials:{read:stored},reports:{'action:read':done?{at:'2026-11-27T10:00:00Z',records:[{type:'metric',key:'count',value:42,phase:'manual'}]}:null}});const m={id,name:'New module',description:'Test',icon:'chart',scope:'universal',contractVersion:2,selectionValid:true,integrationReady:true,selection:ref,versions:[ref],projectConfig:{enabled:true,settings:{}},settings:[],ui};window.wsetModuleManagement.mount(document.querySelector('#host'),{api:{moduleCatalog:async()=>({library:[{...m,presentation:{installed:true,enabled:true,settings:{kind:'universal'},state:'active'}}],items:[],issues:[],project:{id:'p1',name:'Test project'}}),modulePanel:async()=>response(),modulePanelAction:async input=>{if(input.action!=='read'||!stored)throw Error('scope');done=true;return response()},moduleCredential:async input=>{if(input.action!=='read'||input.projectId!=='p1')throw Error('scope');if(input.value!==null&&input.value!=='fake-token-123')throw Error('value');stored=input.value!==null;done=false;return response()}},toast:()=>{},settingsModule:id})}''')
    page.locator('.mm-report[open]').wait_for()
    page.get_by_text('Ingen lokal API-nøkkel',exact=True).wait_for()
    field=page.get_by_label('API-nøkkel for Hent måling')
    assert field.get_attribute('type')=='password'
    field.fill('fake-token-123')
    page.get_by_role('button',name='Lagre nøkkel').click()
    page.get_by_text('Lokal API-nøkkel lagret',exact=True).wait_for()
    assert field.input_value()==''
    page.get_by_role('button',name='Hent måling').click()
    page.locator('.mm-report-metric strong').filter(has_text='42').wait_for()
    page.get_by_role('button',name='Slett nøkkel').click()
    page.get_by_text('Ingen lokal API-nøkkel',exact=True).wait_for()
    assert page.locator('.mm-report-metric strong').count()==0
    assert 'fake-token-123' not in page.locator('body').inner_text()
    browser.close()
print('PASS: actual renderer, password input, save/delete, metric refresh, no secret echo (mock IPC)')
