from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json,subprocess
root=Path(__file__).resolve().parents[1]; ui=root/'designer/ui'
# Real backend projection, real renderer, simulated IPC transport.
js='''import {developmentProjection,changeDevelopment} from './tests/legacy-reference/property-developments.mjs';const row=(id,ref,city,price,project)=>({category:'New',filename:'demo.xml',identity:{sourceCode:'new--demo',externalId:id,reference:ref,developmentRef:project},listing:{type:'Apartment',city,price,currency:'EUR',beds:2,baths:2,builtArea:104,saleOrRent:'sale'},titles:{no:project?'Blue View Residences':''},images:[],descriptions:{},features:[],marking:{status:'available',visible:true,badges:[]}});const rows=[row('a','A-01','Altea',289000,'BVR001'),row('b','A-02','Altea',299000,'BVR001'),row('c','N8638','Orihuela',341000,null)];const state=JSON.parse(process.argv[1]);let site=state.site||{};if(state.command)site=changeDevelopment(site,rows,state.command);const r=developmentProjection(rows,site,state.options||{});console.log(JSON.stringify({site,result:{...r,files:[],errors:[],counts:{New:3,Existing:0},registerSource:'server-cache',registerAt:'2026-12-12T10:04:45Z'}}));'''
def backend(state):return json.loads(subprocess.check_output(['node','--input-type=module','-e',js,json.dumps(state)],cwd=root,text=True))
state={'site':{}}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1500,'height':900});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 def catalog(o):return backend({'site':state['site'],'options':o})['result']
 def change(c):
  state['site']=backend({'site':state['site'],'command':c})['site'];return {'site':state['site'],'projectSession':'p1'}
 pg.expose_function('catalogIPC',catalog);pg.expose_function('changeIPC',change)
 pg.set_content('<style>'+(ui/'style.css').read_text()+'</style><body class="area-properties"><div id="pm-workspace" class="pm-workspace"></div></body>');pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text());pg.evaluate('''async()=>{window.messages=[];const api={propertyLocalCatalog:o=>catalogIPC(o),change:c=>changeIPC(c),save:async()=>({projectSession:'p1'})};await cbpmPropertyManager.init(api,(m)=>messages.push(m),()=>({}),()=>{},{projectSession:()=> 'p1'});}''');pg.set_default_timeout(5000)
 assert pg.locator('.pm-development-row').count()==1
 assert pg.locator('.pm-development-row').inner_text().find('289')>=0
 pg.locator('[data-development-toggle]').click();assert pg.locator('.pm-development-child').count()==2
 pg.locator('[data-development-tab=members]').click();assert pg.locator('.pm-group-member-list button').count()==2
 pg.locator('[data-development-tab=project]').click();pg.locator('[data-development-edit=open]').click();pg.locator('#pm-group-name').fill('Vista Azul');pg.locator('#pm-group-description').fill('Felles beskrivelse');pg.locator('[data-development-action=rename]').click();pg.wait_for_function("document.querySelector('.pm-development-row')?.textContent.includes('Vista Azul')")
 pg.locator('[data-development-toggle]').click(); # collapse or expand depending on retained state
 if pg.locator('.pm-development-child').count()==0:pg.locator('[data-development-toggle]').click()
 pg.locator('.pm-development-child .pm-row-select').first.click();pg.locator('[data-local-detail=development]').click();pg.locator('#pm-development-kind').select_option('unit');pg.locator('[data-development-action=classify]').click();pg.wait_for_function("document.querySelector('#pm-development-kind')?.value==='unit' && !document.querySelector('.pm-empty')")
 pg.locator('[data-development-view=singles]').click();pg.wait_for_function("document.querySelector('.pm-register-table tbody')?.textContent.includes('N8638')");pg.locator('.pm-row-select').first.click();pg.locator('[data-local-detail=development]').click();pg.locator('#pm-development-choice').select_option(index=1);pg.locator('[data-development-action=assign]').click();pg.wait_for_function("document.querySelector('.pm-empty')?.textContent.includes('Ingen treff')")
 pg.locator('[data-development-view=grouped]').click();pg.locator('[data-development-toggle]').click();pg.wait_for_function("document.querySelectorAll('.pm-development-child').length===3")
 pg.locator('[data-development-tab=members]').click();assert pg.locator('.pm-group-member-list button').count()==3
 pg.locator('[data-development-tab=project]').click();assert 'Bekreftede boenheter' in pg.locator('.pm-detail').inner_text()
 for width in (1500,1200,1000):
  pg.set_viewport_size({'width':width,'height':900});assert pg.locator('#pm-workspace').evaluate('(el)=>el.scrollWidth<=el.clientWidth+2'),width
 pg.set_viewport_size({'width':1500,'height':900});out=root/'qa-logs/v1.0.235';out.mkdir(parents=True,exist_ok=True);pg.screenshot(path=str(out/'property-development-register.png'))
 pg.locator('[data-local-view=grid]').click();pg.locator('[data-development-select]').first.click();pg.locator('[data-development-tab=members]').click();assert pg.locator('.pm-group-member-list button').count()==3
 assert not errors,errors
 print('PASS: actual projection and renderer, group expansion, rename, classification, manual assignment, grid, and responsive layout (mock IPC).');b.close()
