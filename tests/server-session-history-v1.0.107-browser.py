"""Render the actual Server / FTP UI with mocked IPC session and file data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 pg=b.new_page(viewport={'width':1500,'height':940});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<html lang="nb"><body><main id="utility-workspace"></main></body></html>')
 for css in ['style.css','module-management.css','server-workspace.css']:pg.add_style_tag(content=(ui/css).read_text())
 pg.evaluate('''()=>{const base={port:22,protocol:'sftp',remoteRoot:'/www'};window.fixture={profiles:[],queue:[],connected:false,busy:false,active:false,defaultLocal:'/tmp',sessions:[{...base,id:'s1',profileId:'p1',profile:'Produksjon',host:'server.example.test',startedAt:'2026-12-03T08:24:00Z',endedAt:'2026-12-03T08:38:00Z',endReason:'disconnect'},{...base,id:'s2',profileId:'p1',profile:'Produksjon',host:'server.example.test',startedAt:'2026-12-02T17:42:00Z',endedAt:'2026-12-02T17:51:00Z',endReason:'disconnect'},{...base,id:'s3',profileId:'p2',profile:'Testserver',host:'test.example.test',startedAt:'2026-12-02T14:10:00Z',endedAt:null,endReason:'interrupted'}],history:[]};const row=(id,sessionId,name,status,direction,size,type='file')=>({id,sessionId,name,status,direction,size,type,profile:'Produksjon',source:'/local/'+name,dest:'/www/'+name,at:'2026-12-03T08:35:00Z'});fixture.history=[row('f1','s1','index.php','done','upload',18000),row('f2','s1','assets/style.css','done','upload',42000),row('f3','s1','logo.webp','done','download',248000),row('f4','s1','assets','done','upload',0,'directory'),row('f5','s1','assets/app.js','skipped','upload',36000),row('f6','s2','old.php','failed','upload',1000),row('old',undefined,'legacy.txt','done','upload',20)];window.cbpm={serverStatus:async()=>structuredClone(fixture),serverList:async(side,path)=>({path,entries:[]})};}''')
 pg.add_script_tag(content=(ui/'server-workspace.js').read_text());pg.evaluate("wsetServerWorkspace.mount(document.querySelector('#utility-workspace'),'test')")
 pg.locator('[data-tab=history]').click();pg.locator('[data-id=s1]').wait_for();assert pg.locator('.fm-session-toggle').count()==4
 assert pg.locator('.fm-history table').count()==0
 pg.locator('[data-id=s1]').click();assert pg.locator('.fm-history tbody tr').count()==5;assert pg.locator('[data-id=s1]').locator('xpath=ancestor::tr').locator('td').nth(3).inner_text()=='3';assert '308 KB' in pg.locator('[data-id=s1]').locator('xpath=ancestor::tr').inner_text()
 pg.screenshot(path=os.environ.get('WSET_SCREENSHOT','/tmp/w107-history.png'),full_page=True)
 pg.locator('#fm-history-profile').select_option('p2');assert pg.locator('.fm-session-toggle').count()==1;pg.locator('[data-id=s3]').click();assert 'Ukjent' in pg.locator('.fm-session-details').inner_text();assert 'Ingen filer' in pg.locator('.fm-session-details').inner_text()
 pg.locator('[data-fm=history-reset]').click();pg.locator('#fm-history-status').select_option('errors');assert pg.locator('.fm-session-toggle').count()==1;assert pg.locator('[data-id=s2]').count()==1
 pg.locator('[data-fm=history-reset]').click();pg.locator('#fm-history-from').fill('2026-12-03');assert pg.locator('[data-id=s2]').count()==0;pg.locator('[data-fm=history-reset]').click();pg.locator('[data-id=legacy]').click();assert pg.locator('.fm-history tbody tr').filter(has_text='legacy.txt').count()==1
 pg.evaluate("fixture.sessions.unshift({...fixture.sessions[0],id:'new',startedAt:'2026-12-03T09:00:00Z',endedAt:null,endReason:null})");pg.locator('[data-id=new]').wait_for();assert pg.locator('[data-id=s1]').get_attribute('aria-expanded')=='true'
 for w in (1500,1200,1040):
  pg.set_viewport_size({'width':w,'height':940});assert pg.locator('#fm-workspace').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),w
 assert not errors,errors
 print('PASS: collapsed sessions, file details, counts, empty/unknown sessions, filters, legacy, polling, responsive widths (mocked IPC).');b.close()
