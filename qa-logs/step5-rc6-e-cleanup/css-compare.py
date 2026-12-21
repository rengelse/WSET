from pathlib import Path
from playwright.sync_api import sync_playwright
import re
roots=[Path('/tmp/rc6e/w/designer/ui'),Path('/tmp/cleanup/w/designer/ui')]
markup='''<div style="container-type:inline-size"><main id="overview-workspace" class="workspace-operational"><section class="ov-middle"><div>A</div><div>B</div></section><section class="workspace-activity-layout"><div>A</div><div>B</div></section></main></div><main class="wa-dashboard wa-compact"><section class="wa-metrics wa-property-metrics"><div class="wa-kpi">A</div><div class="wa-kpi">B</div></section><section class="wa-panel"><header class="wa-chart-head"><h2>Test</h2></header></section></main><div data-property-feed-host><footer class="wset-feed-footer"><button>A</button><button>B</button></footer></div>'''
selectors=['#overview-workspace .ov-middle','.workspace-activity-layout','.wa-property-metrics','.wa-chart-head h2','.wset-feed-footer']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [500,750,1000,1280,1600]:
  vals=[]
  for root in roots:
   page=b.new_page(viewport={'width':width,'height':900}); names=re.findall(r'<link rel="stylesheet" href="\./([^" ]+)"', (root/'index.html').read_text()); css='\n'.join((root/n).read_text() for n in names);page.set_content('<style>'+css+'</style>'+markup);page.evaluate('document.fonts.ready');vals.append(page.evaluate('s=>s.map(x=>{let e=document.querySelector(x),c=getComputedStyle(e);return [Array.from(c).map(k=>[k,c.getPropertyValue(k)]),e.getBoundingClientRect().toJSON()]})',selectors));page.close()
  assert vals[0]==vals[1],width
  print('PASS: five affected elements, all computed CSS properties and geometry identical at viewport',width)
 b.close()
