"""Actual WSET module UI: server deployment only in settings, IPC mocked."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1200,'height':850});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<html><body><main id="modules"></main><main id="legacy"></main></body></html>')
    for css in ['style.css','module-management.css']:page.add_style_tag(path=str(ui/css))
    page.evaluate((ui/'module-management.js').read_text())
    page.evaluate('''()=>{const mk=(id,enabled,serverDeployment,scope='universal')=>{const ref={id,version:'2.1.1',checksum:'a'.repeat(64)};return {id,name:id,description:'Test',scope,engine:'cbpm-astro-v1',versions:[ref],selection:ref,selectionValid:true,serverDeployment,presentation:{enabled,installed:true,state:enabled?'active':'inactive',settings:{kind:scope==='universal'?'universal':'legacy'}},projectConfig:{enabled,settings:{flag:true}},settings:[{id:'flag',type:'boolean',label:'Flagg',default:true}]}};window.modules=[mk('smart-assistant',true,true,'website'),mk('website-seo',true,true),mk('no-runtime',true,false),mk('inactive',false,true),mk('website-analytics',true,true,'hybrid'),mk('website-security-production-protection',true,true,'hybrid')];window.project={id:'fixture',name:'Nettsted A'};window.calls=[];window.profile={id:'a',name:'Server A',host:'a.example.test',port:22,protocol:'sftp'};window.connected=true;window.busyServer=false;window.reply='normal';window.api={moduleCatalog:async()=>({library:modules,archived:[],items:[],issues:[],project}),serverStatus:async()=>({connected,profileId:profile.id,profiles:[profile],busy:busyServer}),moduleDeployment:async input=>{calls.push(input);if(reply==='error')throw Error('Feil nettsted');if(reply==='cancel')return {cancelled:true};return input.operation==='verify'?{oldVersions:['2.1.0'],version:'2.1.1',count:2,missing:0,verified:false}:{updated:true,version:'2.1.1'};}};window.mount=(id=null)=>wsetModuleManagement.mount(document.getElementById('modules'),{api,toast:()=>{},settingsModule:id});window.legacy=id=>{document.getElementById('legacy').replaceChildren();wsetModuleManagement.mountDeployment(document.getElementById('legacy'),{api,module:modules.find(m=>m.id===id),project});};mount();}''')
    page.locator('[data-mm-library]').first.wait_for();assert page.locator('[data-mm-deployment]').count()==0
    assert page.locator('[data-mm-import]').is_visible()
    page.evaluate("mount('website-seo')");panel=page.locator('[data-mm-deployment]');panel.wait_for();assert panel.count()==1
    assert panel.get_by_text('Nettsted A',exact=True).is_visible();assert panel.get_by_text('Server A · a.example.test:22 (SFTP)').is_visible()
    verify=panel.get_by_role('button',name='Verifiser serverinstallasjon');deploy=panel.get_by_role('button',name='Installer / reparer modul')
    verify.click();panel.get_by_text('2.1.0',exact=True).wait_for();panel.get_by_text('2 modulfiler må oppdateres.').wait_for()
    page.locator('[data-mm-setting=flag]').uncheck();deploy.click();panel.get_by_text('Lagre modulinnstillingene før serverinstallasjon.').wait_for();assert page.evaluate('calls.length')==1
    page.evaluate("mount('website-seo')");verify.click();page.evaluate("profile={...profile,id:'b',name:'Server B',host:'b.example.test'}");deploy.click();panel.get_by_text('Serverprofilen er endret.',exact=False).wait_for();assert page.evaluate('calls.length')==2
    deploy.click();panel.get_by_text('Modul 2.1.1 overført og filverifisert.').wait_for();assert panel.locator('[data-deploy-version]').inner_text()=='2.1.1'
    assert page.evaluate('calls.map(x=>[x.id,x.projectId,x.expectedProfileId,x.operation])')==[['website-seo','fixture','a','verify'],['website-seo','fixture','a','verify'],['website-seo','fixture','b','deploy']]
    page.evaluate("reply='cancel'");deploy.click();panel.get_by_text('Avbrutt – ingen filer endret.').wait_for()
    page.evaluate("reply='error'");verify.click();panel.get_by_text('Feil nettsted').wait_for();assert panel.locator('[data-deploy-version]').inner_text()=='Ikke verifisert'
    for width in [1200,800,500]:
        page.set_viewport_size({'width':width,'height':850});assert panel.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
    for mid in ['no-runtime','inactive']:
        page.evaluate('mount('+repr(mid)+')');page.locator('.mm-ws').wait_for();assert panel.count()==0
    page.evaluate("connected=false;mount('website-seo')");panel.wait_for();panel.get_by_text('Ingen aktiv servertilkobling').wait_for();assert deploy.is_disabled() and verify.is_disabled()
    page.evaluate("connected=true;profile={...profile,protocol:'ftp'};mount('website-seo')");panel.get_by_text('Separat modulinstallasjon krever SFTP.').wait_for();assert deploy.is_disabled()
    page.evaluate("profile={...profile,protocol:'sftp'};reply='normal';mount();legacy('smart-assistant')");panel=page.locator('#legacy [data-mm-deployment]');panel.wait_for();panel.get_by_role('button',name='Verifiser serverinstallasjon').click();panel.get_by_text('2.1.0',exact=True).wait_for();assert page.evaluate('calls.at(-1).id')=='smart-assistant'
    for mid in ['website-analytics','website-security-production-protection']:
        page.evaluate('legacy('+repr(mid)+')');assert panel.count()==0
    assert not errors,errors
    browser.close();print('PASS: global library without deployment, universal and legacy settings, project/profile binding, unsaved edits, cancellation/error, incompatible/inactive exclusion, SFTP, no duplicate specialized installation.')
