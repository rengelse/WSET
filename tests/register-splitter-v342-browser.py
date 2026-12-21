"""Actual shared content register and splitter; simulated IPC for both public/private views."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ui=Path(__file__).resolve().parents[1]/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page(viewport={'width':1600,'height':950});pg.set_default_timeout(5000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<main id="root" style="margin-left:213px"></main>');pg.evaluate("Object.defineProperty(window,'localStorage',{value:{m:new Map(),getItem(k){return this.m.get(k)||null},setItem(k,v){this.m.set(k,String(v))},removeItem(k){this.m.delete(k)}}})")
 pg.add_style_tag(content=(ui/'style.css').read_text())
 for f in ['workspace-kpi.js','register-splitter.js','content-register.js']:pg.evaluate((ui/f).read_text())
 pg.evaluate('''()=>{window.calls=[];window.edits=[];window.mount=(kind)=>{const root=document.getElementById('root');root.innerHTML='<div id="inner"></div>';const d={category:kind==='furniture'?'complete':'villa',price:{currency:'EUR',amount:1000,from:100},town:'Altea',beds:3,guests:4,supplier:'Demo supplier',roomCount:3};const rows=[{id:'a',title:{no:'Privat utkast'},publicTitle:{no:'Offentlig bolig'},reference:'U1',publicReference:'P1',published:true,pending:true,eligible:true,publicDetails:{...d,town:'Calpe',supplier:'Offentlig leverandør'},details:d},{id:'b',title:{no:'Ny annonse'},reference:'N1',published:false,pending:true,eligible:false,details:d}];const api={};api[kind==='furniture'?'furnitureDatabase':'rentalDatabase']=async input=>{calls.push({kind,input});return {revision:'r1',items:rows}};wsetContentRegister.mount(root.firstElementChild,{api,kind,onEdit:(id,rev)=>edits.push({id,rev})});};mount('rental');}''')
 def verify(kind):
  pg.locator('[data-cr=select]').first.click();s=pg.locator('.pm-detail-splitter');s.wait_for();a=pg.locator('.pm-detail');t=pg.locator('.pm-register');assert abs(a.bounding_box()['height']-t.bounding_box()['height'])<=1;assert abs(a.bounding_box()['y']-t.bounding_box()['y'])<=1;assert a.get_by_text('Offentlig bolig').is_visible();assert a.get_by_text('Privat utkast').count()==0;assert a.get_by_text('P1',exact=False).count()>0
  if kind=='rental':
   assert a.get_by_text('Calpe',exact=True).count()==1;old=a.bounding_box()['width'];s.focus();pg.keyboard.press('ArrowLeft');assert a.bounding_box()['width']>=old+15;pg.keyboard.press('ArrowLeft');assert a.bounding_box()['width']>=old+31;pg.evaluate('window.saved=Number(localStorage.getItem("wset.register.detail.width"))')
  else: assert a.get_by_text('Offentlig leverandør',exact=True).count()==1;assert abs(a.bounding_box()['width']-pg.evaluate('saved'))<=1
  pg.locator('.pm-detail [data-cr=edit]').click();assert pg.evaluate("edits.at(-1).id==='a'&&edits.at(-1).rev==='r1'")
  pg.locator('[data-cr=pending]').click();pg.locator('[data-cr=select][data-id=a]').click();assert a.get_by_text('Privat utkast',exact=True).count()==1;assert a.get_by_text('Offentlig bolig').count()==0;assert abs(a.bounding_box()['width']-pg.evaluate('saved'))<=1
  if os.environ.get('WSET_TEST_SCREENSHOT_DIR'):pg.screenshot(path=str(Path(os.environ['WSET_TEST_SCREENSHOT_DIR'])/(kind+'.png')))
  pg.locator('[data-cr=close-detail]').click();assert s.count()==0;assert pg.locator('.pm-register-layout').evaluate('e=>!e.classList.contains("has-detail")');assert pg.evaluate("calls.every(c=>c.input.action==='register')")
 verify('rental');pg.evaluate("mount('furniture')");verify('furniture');assert not errors,errors;print('PASS: rental and furniture published/pending details use correct snapshots; shared keyboard resize, remembered width, edit ID and revision, close, no writes.');b.close()
