"""Chromium exercises the actual extracted publication choice handler with stubbed project/IPC, not the full application."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ui=Path(__file__).resolve().parents[1]/'designer/ui'
source=(ui/'app.js').read_text();start=source.index(' let rentalChoiceBusy=false;');end=source.index(' async function openPublication(kind,',start)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<html><body><button id="rental">Utleiekatalog</button></body></html>');pg.add_style_tag(content=(ui/'style.css').read_text());pg.evaluate((ui/'confirmation-dialog.js').read_text());pg.evaluate('''()=>{window.calls=[];window.messages=[];window.allow=true;window.scope='a';}''')
 pg.evaluate('''()=>{const current={};const api={rentalDatabase:async v=>{calls.push(v.action);return {rentals:6,published:0,imported:6}}};const publicationLicensed=()=>true,serverLicensed=()=>window.allow,feature=()=>true,projectScope=()=>window.scope,sameProject=s=>s===window.scope,toast=(...v)=>messages.push(v),openPublication=async k=>calls.push(k);'''+source[start:end]+'''document.getElementById('rental').onclick=async()=>{window.pending=true;try{await openRentalPublication();}finally{window.pending=false;}};}''')
 def choose(name):pg.get_by_role('dialog').get_by_role('button',name=name,exact=True).click()
 def start():pg.wait_for_function('!window.pending');pg.locator('#rental').click()
 start();choose('Avbryt');assert pg.evaluate('calls.length')==0
 start();choose('FTP');pg.wait_for_function("calls.includes('Rentals')")
 start();choose('Importer ZIP');pg.wait_for_function("calls.includes('import')")
 for button,action in [('Hent','pull'),('Lagre','save'),('Publiser','publish')]:
  start();choose('Database');choose(button);pg.wait_for_function(f"calls.includes('{action}')")
 start();choose('Database');pg.get_by_role('dialog').get_by_role('button',name='Lagre',exact=True).wait_for();pg.evaluate("scope='b'");choose('Lagre');pg.wait_for_function('!window.pending');assert pg.evaluate("calls.filter(x=>x==='save').length") == 1
 pg.evaluate('allow=false');start();pg.wait_for_function("calls.filter(x=>x==='Rentals').length===2")
 assert not errors,errors;print('PASS: existing publication choice handler, FTP fallback, import, pull/save/publish, cancel and changed-project guard (isolated Chromium + simulated IPC).');b.close()
