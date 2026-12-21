"""Actual dashboard JS in Chromium; mock IPC only, no production projects."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    page=b.new_page();page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<div id="host"></div>')
    page.evaluate('''()=>{window.rows=[];window.fail=true;window.reported=[];window.toasts=[];window.api={dashboardList:async()=>{if(fail){fail=false;throw Error('Midlertidig opptatt')}return {items:rows.map(x=>({...x})),issues:[],activeRoot:'',dirty:false}}};const original=window.setInterval;window.setInterval=(fn,ms)=>original(fn,Math.min(ms,100));}''')
    page.evaluate((root/'designer/ui/project-dashboard.js').read_text())
    page.evaluate('''()=>{wsetProjectDashboard.mount(document.getElementById('host'),{api,current:null,open:async()=>{},toast:(...a)=>toasts.push(a),onList:items=>reported.push(items.map(x=>x.id))});}''')
    page.wait_for_function("reported.length>0")
    assert page.locator('.pdash-status').inner_text()=='0 av 0 nettsteder'
    assert page.evaluate('toasts.length')==1
    page.evaluate("rows.push({id:'a',root:'C:/WSET/Projects/A',name:'Restored project',readable:true})")
    page.get_by_role('heading',name='Restored project',exact=True).wait_for()
    assert page.locator('.pdash-status').inner_text()=='1 av 1 nettsteder'
    page.evaluate("rows.push({id:'b',root:'C:/WSET/Projects/B',name:'Other project',readable:true})")
    page.get_by_role('heading',name='Other project',exact=True).wait_for()
    assert page.locator('.pdash-status').inner_text()=='2 av 2 nettsteder'
    page.evaluate("rows.splice(0,1)")
    page.get_by_role('heading',name='Restored project',exact=True).wait_for(state='detached')
    assert page.locator('.pdash-status').inner_text()=='1 av 1 nettsteder'
    assert not errors,errors
    print('PASS: initial transient IPC error auto-retries; new, restored and removed projects update count and cards without reopening dashboard.')
    b.close()
