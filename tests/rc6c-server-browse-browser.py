"""Actual Server / FTP renderer, controlled IPC: local read remains available during a remote job."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content('<div id="background-job-tray"></div><div id="host"></div>')
 page.evaluate('''()=>{window.calls=[];window.cbpm={serverStatus:async()=>({profiles:[{id:'p',name:'Test',protocol:'sftp',host:'example.test',port:22,username:'a'}],profileId:'p',connected:true,busy:true,active:true,defaultLocal:'/project/Publish',queue:[{name:'x.zip',direction:'upload',size:100,bytes:50,status:'running',type:'file'}],history:[],sessions:[]}),serverList:async(side,path)=>{calls.push([side,path]);if(side==='remote')throw Error('remote resource in use');return {path,entries:path.endsWith('/child')?[{name:'index.html',type:'file',size:20}]:[{name:'child',type:'directory',size:0}]};},serverChooseLocal:async()=>'/project/Publish',serverCancel:async()=>true};}''')
 page.evaluate((ui/'server-workspace.js').read_text());page.evaluate("wsetServerWorkspace.mount(document.querySelector('#host'),'project')")
 page.locator('[data-panel=local] [data-entry]').first.wait_for();assert page.locator('[data-panel=local] [data-fm=refresh]').is_enabled();assert page.locator('[data-panel=remote] [data-fm=refresh]').is_disabled();assert page.locator('[data-panel=local] [data-fm=mkdir]').is_disabled()
 page.locator('[data-panel=local] [data-entry]').first.dblclick();page.get_by_text('index.html',exact=True).wait_for();assert page.evaluate('calls.every(x=>x[0]==="local")');assert page.locator('.fm-queue-toggle progress').count()==0;assert not errors,errors
 print('PASS: actual FTP renderer; local browsing during simulated remote transfer; remote mutation remains guarded; no duplicated global queue meter.');b.close()
