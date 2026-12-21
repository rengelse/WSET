"""Project deletion confirmation and dashboard updates (mock Electron IPC)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);page=browser.new_page(viewport={'width':1400,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<style>'+(ui/'style.css').read_text()+(ui/'project-dashboard.css').read_text()+'</style><div id="host"></div>')
 page.evaluate('''()=>{let rows=[{id:'one',root:'D:/WSET/Projects/One',name:'Active example',readable:true},{id:'two',root:'D:/WSET/Projects/Two',name:'Second example',readable:true}];window.calls=[];window.failDelete=true;window.api={dashboardList:async()=>({items:rows,issues:[],activeRoot:rows.some(p=>p.id==='one')?'D:/WSET/Projects/One':'',dirty:false}),dashboardDelete:async(id,root)=>{calls.push([id,root]);if(window.failDelete)throw Error('Papirkurven er utilgjengelig');rows=rows.filter(p=>p.id!==id);return {closedActive:id==='one',warnings:[]};}};}''')
 page.evaluate((ui/'project-dashboard.js').read_text());page.evaluate('''()=>window.wsetProjectDashboard.mount(document.getElementById('host'),{api:window.api,current:null,open:()=>{},copy:()=>{},exportProject:()=>{},toast:()=>{}})''');page.locator('.pdash-card').first.wait_for()
 def open_delete(name):
  card=page.locator('.pdash-card').filter(has=page.get_by_role('heading',name=name));card.locator('.pdash-more summary').click();card.get_by_role('button',name='Slett prosjekt').click();return page.locator('.pdash-delete-dialog')
 dialog=open_delete('Active example');assert dialog.get_by_text('D:/WSET/Projects/One').is_visible();assert dialog.get_by_text('Det aktive prosjektet lukkes.',exact=False).is_visible();assert dialog.get_by_role('button',name='Avbryt').evaluate('el=>document.activeElement===el');dialog.get_by_role('button',name='Avbryt').click();assert page.evaluate('calls.length')==0
 dialog=open_delete('Active example');dialog.get_by_role('button',name='Slett prosjekt').click();dialog.get_by_text('Papirkurven er utilgjengelig').wait_for();assert page.locator('.pdash-card').count()==2;page.evaluate('window.failDelete=false');dialog.get_by_role('button',name='Slett prosjekt').click();page.get_by_text('1 av 1 nettsteder').wait_for();assert page.get_by_role('heading',name='Second example').is_visible();assert page.evaluate('calls.every(c=>c[0]==="one"&&c[1]==="D:/WSET/Projects/One")')
 for w in (1400,1040,960):
  page.set_viewport_size({'width':w,'height':820});dialog=open_delete('Second example');assert dialog.evaluate('el=>el.scrollWidth<=el.clientWidth+1');dialog.get_by_role('button',name='Avbryt').click()
 assert not errors,errors;print('PASS: cancel, named project and path, error, retry, active deletion, refresh and 3 viewport sizes (mock IPC).');browser.close()
