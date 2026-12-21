"""Actual WSET HTML and signed module in Chromium. Loopback HTTP is separately tested; browser fetch is bridged to the fixture server because browser navigation is blocked in this environment."""
import os,sys,json,subprocess,re,urllib.request,urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
archive=os.environ.get('WSET_CURRENCY_MODULE_ARCHIVE')
if not archive: raise SystemExit('Set WSET_CURRENCY_MODULE_ARCHIVE to the separate signed module ZIP')
server=subprocess.Popen(['node',str(root/'tests/currency-core-decoupling-v1.0.111-preview-fixture.mjs'),archive],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
try:
 url=json.loads(server.stdout.readline())['url']
 def change(enabled,mode='fresh',settings=None):
  server.stdin.write(json.dumps(dict(enabled=enabled,mode=mode,settings=settings or {}))+'\n');server.stdin.flush();assert json.loads(server.stdout.readline())['ok']
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);pg=browser.new_page();pg.set_default_timeout(7000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  path='/no/mobler-interior/'
  def http(path):
   assert path.startswith('/') and not path.startswith('//'),path
   try:
    with urllib.request.urlopen(url+path,timeout=8) as r:return {'status':r.status,'type':r.headers.get('Content-Type',''),'body':r.read().decode('utf-8')}
   except urllib.error.HTTPError as e:return {'status':e.code,'type':e.headers.get('Content-Type',''),'body':e.read().decode('utf-8')}
  pg.expose_function('testHttp',http)
  def load():
   response=http(path);assert response['status']==200;html=response['body'];scripts=re.findall(r'<script[^>]*src="([^"]*currency-pricing[^"]*\.js)"[^>]*>',html)
   stripped=re.sub(r'<script\b[^>]*src="[^"]*"[^>]*>\s*</script>','',html);stripped=re.sub(r'<link\b[^>]*href="[^"]*"[^>]*>','',stripped)
   pg.goto('about:blank');pg.set_content(stripped,wait_until='domcontentloaded')
   pg.evaluate("""()=>{window.fetch=async path=>{const r=await testHttp(String(path));return new Response(r.body,{status:r.status,headers:{'Content-Type':r.type}})}}""")
   for src in scripts:
    pg.add_style_tag(content=http('/assets/wset-modules/currency-pricing/prices.css')['body']);pg.evaluate("source=>new Function('location',source)({hostname:'127.0.0.1'})",http(src)['body'])
   return scripts
  assert not load();price=pg.locator('[data-wset-price="19990"]');price.wait_for();original=price.inner_text();assert pg.locator('.wset-cp-projection').count()==0;assert 'currency-pricing/prices.js' not in http(path)['body']
  change(True,settings={'selection':'both','display':'both','standard_currency':'EUR','currencies':['EUR','NOK','USD'],'decimals':'0','show_date':True,'rate_source':'ecb'})
  load();pg.locator('.wset-cp-projection').first.wait_for();assert price.inner_text()==original and price.is_visible();assert 'NOK' in pg.locator('.wset-cp-value').first.inner_text();assert 'ECB' in pg.locator('.wset-cp-date').first.inner_text();select=pg.locator('.wset-cp-control select');select.select_option('USD');pg.wait_for_function("document.querySelector('.wset-cp-value').textContent.includes('USD')")
  select.select_option('original');pg.wait_for_function("!document.querySelector('.wset-cp-projection')");assert price.is_visible();select.select_option('NOK');pg.wait_for_function("document.querySelector('.wset-cp-value').textContent.includes('NOK')")
  # A new dynamic price in a different original currency must be converted with its own amount.
  pg.evaluate("""()=>{const n=document.createElement('strong');n.id='dynamic-usd';n.dataset.wsetPrice='100';n.dataset.wsetCurrency='USD';n.dataset.wsetPriceKind='fixed';n.textContent='100 USD';document.body.append(n)}""");pg.wait_for_function("document.querySelector('#dynamic-usd + .wset-cp-projection .wset-cp-value')?.textContent.includes('NOK')");assert pg.locator('#dynamic-usd').inner_text()=='100 USD'
  settings={'selection':'auto','display':'converted','standard_currency':'EUR','currencies':['EUR','NOK','USD'],'decimals':'0','show_date':True,'rate_source':'ecb'}
  change(True,settings=settings);load();pg.locator('.wset-cp-projection').first.wait_for();assert not price.is_visible()
  for mode in ['offline','stale']:
   change(True,mode,settings);load();price.wait_for();pg.wait_for_timeout(350);assert price.is_visible();assert pg.locator('.wset-cp-projection').count()==0
  change(False);load();price.wait_for();assert 'currency-pricing/prices.js' not in http(path)['body'];assert price.inner_text()==original
  assert not errors,errors
  browser.close();print('PASS: actual WSET-rendered HTML and signed module in Chromium with bridged HTTP, automatic/manual choice, dynamic USD price, converted-only, stale/offline fallback, disabled module, unchanged original price. Test exchange rates are simulated.')
finally:
 try:server.stdin.write('{"exit":true}\n');server.stdin.flush();server.stdin.close();server.wait(timeout=8)
 except Exception:server.kill();server.wait()
