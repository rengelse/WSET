"""Exercise the actual modal in Chromium; IPC is simulated, no real server access."""
from pathlib import Path
import os, re
from playwright.sync_api import sync_playwright
ui=Path(__file__).resolve().parents[1]/'designer/ui'
html=(ui/'index.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]+>','',html);html=re.sub(r'<script src="[^\"]+" defer></script>','',html)
for name in ['style.css','server-workspace.css']:
    html=html.replace(f'<link rel="stylesheet" href="./{name}">','<style>'+(ui/name).read_text()+'</style>')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM') or '/usr/bin/chromium',args=['--no-sandbox'])
    pg=browser.new_page(viewport={'width':1440,'height':1000});pg.set_default_timeout(5000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.set_content(html)
    pg.evaluate(r'''()=>{let profiles=[{id:'p1',name:'cbpms',protocol:'sftp',port:22,host:'ssh-cbpms.alwaysdata.net',username:'cbpms',keyFile:'',remoteRoot:'/home/cbpms',accountRoot:'/home/cbpms',webRoot:'www',localRoot:'C:\\WSET\\Projects\\CB1\\Publish',tlsMode:'explicit',hasSecret:true,needsPassword:false}];window.testCalls=0;window.saveCalls=0;window.cbpm={state:async()=>null,recentProjects:async()=>[],onExportProgress:()=>{},serverStatus:async()=>structuredClone({profiles,queue:[],history:[],connected:false,active:false,busy:false,profileId:null,defaultLocal:'C:\\WSET\\Publish'}),serverList:async(side,path)=>({path,entries:[]}),serverSave:async x=>{window.saveCalls++;window.lastSaved=x;const p={...profiles[0],...x,port:Number(x.port)};delete p.password;delete p.passphrase;profiles=[p];return p;},serverTest:async(id,credentials)=>{if(id!=='p1'||credentials!==undefined)throw Error('Unexpected test arguments');window.testCalls++;await new Promise(r=>setTimeout(r,150));if(window.failTest)throw Error('Simulated server failure');return {ok:true}},serverChooseLocal:async()=> 'C:\\WSET\\Other',serverChooseKey:async()=> 'C:\\Keys\\id_ed25519'}}''')
    for name in ['workspace-kpi.js','app-i18n.js','property-drafts.js','property-manager.js','language-workspace.js','server-workspace.js','app.js']:pg.evaluate((ui/name).read_text())
    pg.locator('[data-area=server]').click();pg.locator('#fm-workspace').wait_for();pg.locator('[data-tab=profiles]').click();pg.locator('[data-fm=edit-profile]').click();f=pg.locator('.fm-dialog');f.wait_for()
    assert f.locator('h3').all_text_contents()==['Tilkobling','Mapper','SMTP og webrot','Status og validering']
    test=f.get_by_role('button',name='Test tilkobling',exact=True)
    assert test.is_enabled();assert f.locator('[name=remember]').is_checked();assert f.locator('[name=clearSecret]').is_visible()
    assert f.locator('[data-profile-smtp]').inner_text()=='Mapper angitt – ikke verifisert på serveren.'
    pg.screenshot(path=os.environ.get('WSET_PROFILE_SCREENSHOT','/tmp/w183-profile.png'))
    for width,height in [(1440,1000),(1366,768),(900,650),(600,700)]:
        pg.set_viewport_size({'width':width,'height':height});pg.wait_for_timeout(60)
        assert f.evaluate('(d)=>{const r=d.getBoundingClientRect(),b=d.querySelector(".fm-dialog-body"),footer=d.querySelector("footer").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&b.scrollWidth<=b.clientWidth+1&&footer.bottom<=innerHeight&&footer.top>=0}'),(width,height)
        f.locator('.fm-dialog-body').evaluate('(b)=>b.scrollTop=b.scrollHeight');assert f.get_by_role('button',name='Lagre profil').is_visible()
    pg.set_viewport_size({'width':1440,'height':1000});f.locator('.fm-dialog-body').evaluate('(b)=>b.scrollTop=0')
    test.click();pg.wait_for_function("document.querySelector('[data-profile-test-result]').textContent==='Tilkoblingen er verifisert.'");assert pg.evaluate('window.testCalls===1&&window.saveCalls===0')
    pg.evaluate('window.failTest=true');test.click();f.locator('.fm-dialog-error').wait_for();assert 'Simulated server failure' in f.locator('.fm-dialog-error').inner_text();assert test.is_enabled();pg.evaluate('window.failTest=false')
    f.locator('[name=host]').fill('changed.example.test');assert test.is_disabled();f.locator('[name=host]').fill('ssh-cbpms.alwaysdata.net');assert test.is_enabled()
    f.locator('[name=protocol]').select_option('ftp');assert f.locator('[name=port]').input_value()=='21';assert not f.locator('[name=keyFile]').is_visible();assert f.locator('[data-ftp-warning]').is_visible();assert f.locator('[data-profile-smtp]').inner_text()=='Krever SFTP eller FTPS.'
    f.locator('[name=protocol]').select_option('ftps');assert f.locator('[name=tlsMode]').is_visible();f.locator('[name=tlsMode]').select_option('implicit');assert f.locator('[name=port]').input_value()=='990';f.locator('[name=protocol]').select_option('sftp');assert f.locator('[name=port]').input_value()=='22';assert f.locator('[name=passphrase]').is_visible()
    f.locator('[name=accountRoot]').fill('/home/cbpms/www');assert f.locator('[data-profile-smtp]').inner_text()=='Kontroller kontomappen.';f.locator('[name=accountRoot]').fill('');assert f.locator('[data-profile-smtp]').inner_text()=='Kontomappe ikke angitt.';f.locator('[name=accountRoot]').fill('/home/cbpms')
    f.locator('[data-fm=pick-local]').click();assert f.locator('[name=localRoot]').input_value().endswith('Other');assert test.is_disabled()
    f.locator('[data-fm=pick-key]').click();assert f.locator('[name=keyFile]').input_value().endswith('id_ed25519');f.locator('[name=keyFile]').fill('')
    # Editor UI locale is independent of persisted field values.
    for lang,title in [('en','Edit server profile'),('es','Editar perfil de servidor'),('no','Rediger serverprofil')]:
        pg.evaluate('(lang)=>cbpmDesignerUi.setLanguage(lang)',lang);assert f.locator('h2').inner_text()==title;assert f.locator('[name=accountRoot]').input_value()=='/home/cbpms'
    f.get_by_role('button',name='Lagre profil').click();pg.wait_for_function('window.saveCalls===1');assert pg.evaluate("window.lastSaved.accountRoot==='/home/cbpms'&&window.lastSaved.webRoot==='www'&&window.lastSaved.remoteRoot==='/home/cbpms'&&window.lastSaved.remember&&!window.lastSaved.clearSecret")
    pg.locator('[data-fm=new-profile]').click();assert f.get_by_role('button',name='Test tilkobling').is_disabled();f.get_by_role('button',name='Avbryt').click();assert pg.evaluate('window.saveCalls===1');assert not errors,errors
    print('PASS: four sections, fixed header/footer at four window sizes, saved-profile test success/failure, dirty/new guards, protocol switching, password controls, folder/key selection, status, NO/EN/ES, save and cancel (simulated IPC).');browser.close()
