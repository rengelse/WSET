"""Chromium UI smoke test, actual renderer + mock authorized IPC bridge."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1100,'height':800})
    page.set_content('<main id="host"></main>')
    for css in ['style.css','module-management.css']:page.add_style_tag(path=str(root/css))
    page.add_script_tag(path=str(root/'module-management.js'))
    page.evaluate('''()=>{const id='brand-new-module',ref={id,version:'1.0.0',checksum:'a'.repeat(64)},ui={actions:[{id:'check',label:'Run check'}],panels:[{id:'a',title:'New panel',source:'action:check',blocks:[{type:'metric',key:'score',label:'Score'},{type:'messages',label:'Messages'},{type:'table',label:'Results'}]}]};let done=false;const response=()=>({ref,ui,reports:{'action:check':done?{at:'2026-11-27T10:00:00Z',records:[{type:'metric',key:'score',value:42,phase:'manual'},{type:'message',message:'<b>text only</b>',phase:'manual'}]}:null}});const m={id,name:'New module',description:'Test',icon:'chart',scope:'universal',contractVersion:2,selectionValid:true,integrationReady:true,selection:ref,versions:[ref],projectConfig:{enabled:true,settings:{}},settings:[],ui};const legacy={id:'legacy',name:'Legacy module',description:'Test',icon:'bot',scope:'website',selectionValid:false,versions:[{id:'legacy',version:'1.0.0',checksum:'b'.repeat(64)}]};window.wsetModuleManagement.mount(document.querySelector('#host'),{api:{moduleCatalog:async()=>({library:[{...m,presentation:{installed:true,enabled:true,settings:{kind:'universal'},state:'active'}},legacy],items:[],issues:[],project:{id:'p1',name:'Test project'}}),modulePanel:async input=>{if(input.projectId!=='p1')throw Error('scope');return response()},modulePanelAction:async input=>{if(input.action!=='check'||input.ref.checksum!==ref.checksum)throw Error('action');done=true;return response()}},toast:()=>{},settingsModule:id})}''')
    page.locator('.mm-report[open]').wait_for()
    page.get_by_text('Ingen rapport for valgt versjon og innstillinger.').wait_for()
    page.get_by_role('button',name='Run check').click()
    page.get_by_text('42',exact=True).first.wait_for()
    assert page.locator('.mm-report-metric strong').inner_text()=='42'
    assert page.locator('.mm-report table tbody tr').count()==1
    assert page.get_by_text('<b>text only</b>',exact=True).count()==1
    assert page.locator('.mm-report b').count()==0
    assert page.locator('[data-mm-library="legacy"] .mm-report').count()==0
    page.get_by_role('button',name='Oppdater rapport').click()
    page.get_by_text('42',exact=True).first.wait_for()
    browser.close()
print('PASS: actual module renderer, no report, manual action, metric, table, text escaping, refresh, legacy unaffected (mock IPC)')
