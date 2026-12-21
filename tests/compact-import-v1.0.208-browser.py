from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1];ui=root/'designer/ui'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=b.new_page(viewport={'width':1600,'height':900});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content('<style>'+ (ui/'style.css').read_text()+'</style><style>body{margin:0}#pm-workspace{margin-left:210px}</style><div id="pm-workspace" class="pm-workspace"></div>');pg.evaluate("document.body.classList.add('area-properties')");pg.evaluate((ui/'workspace-kpi.js').read_text());pg.evaluate((ui/'property-manager.js').read_text());pg.evaluate('''async()=>{window.filters=[];const counts={pending:14,new:0,price:1,changed:1,duplicate:12,missing:0,returned:0,draft:0,rejected:1};const api={propertyLocalCatalog:async()=>({records:[],files:[],errors:[],total:0,page:1,pages:1}),propertyUrlQueue:async o=>{filters.push(o.status);return {rows:[],total:0,page:1,pages:1,counts,filters:{sources:[],types:[]}}}};await window.cbpmPropertyManager.init(api,()=>{},()=>({}),()=>{},{});window.cbpmPropertyManager.renderCanvas();}''')
 pg.locator('[data-property-mode=queue]').click();pg.locator('[data-queue-status="new"]:not(:disabled)').wait_for()
 buttons=pg.locator('.pm-queue-filter');assert buttons.count()==9
 assert buttons.locator('svg[aria-hidden=true]').count()==9
 assert pg.locator('.pm-queue-filter.is-empty').count()==4
 expected=['','new','price','changed','duplicate','missing','returned','draft','rejected']
 assert buttons.evaluate_all('(els)=>els.map(e=>e.dataset.queueStatus)')==expected
 for status in expected:
  sel=pg.locator(f'[data-queue-status="{status}"]');sel.click();pg.wait_for_function('(s)=>filters.at(-1)===s && document.querySelector(`button[data-queue-status="${s}"]`)?.getAttribute("aria-pressed")==="true" && !document.querySelector(`button[data-queue-status="${s}"]`).disabled',arg=status)
  assert pg.locator('#queue-status').input_value()==status
  assert pg.locator('.pm-queue-filter.active').count()==1
  assert sel.evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgb(23, 105, 210)'
 pg.locator('[data-queue-status="changed"]').click();pg.locator('[data-queue-status="changed"]:not(:disabled)').wait_for()
 for width in (1600,1280,1040,800):
  pg.set_viewport_size({'width':width,'height':900});metrics=buttons.evaluate_all('(els)=>({rows:new Set(els.map(e=>Math.round(e.getBoundingClientRect().top))).size,height:els[0].parentElement.getBoundingClientRect().height,overflow:els[0].parentElement.scrollWidth>els[0].parentElement.clientWidth+1})');print(width,metrics);assert not metrics['overflow'];assert metrics['rows']==1 if width==1600 else metrics['rows']<=4
 assert not errors,errors
 print('PASS: nine filters, icons, zero states, selection, request values, responsive layout and no renderer errors.');b.close()
