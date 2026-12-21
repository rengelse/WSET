from playwright.sync_api import sync_playwright
from pathlib import Path
from pathlib import Path
p=str(Path(__file__).resolve().parents[1]/'designer'/'ui')+'/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1500,'height':920})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<div id="target"></div>')
 page.add_style_tag(path=p+'server-workspace.css')
 page.evaluate('''() => {
 window.cbpm={
   serverStatus:async()=>({profiles:[{id:'p',name:'Testserver',protocol:'sftp',remoteRoot:'/www'}],profileId:'p',connected:true,busy:false,queue:[],history:[],defaultLocal:'C:/Publish'}),
   serverList:async(side,path)=>({path,entries:path.endsWith('Furniture/')||path.endsWith('Furniture')?[{name:'fragments',type:'directory'},{name:'images',type:'directory'}]:path.endsWith('/fragments')?[{name:'nl',type:'directory'}]:path.endsWith('/fragments/nl')?[{name:'packages',type:'directory'}]:path.endsWith('/fragments/nl/packages')?[{name:'demo-terrace-and-sun.html',type:'file',size:128}]:[]}),
   publicationStart:async()=>({started:true})
 };
 }''')
 page.add_script_tag(path=p+'server-workspace.js')
 page.evaluate('''() => {
 window.wsetServerWorkspace.showPublicationPreview('test',{kind:'Furniture',prefix:'storage/imports/Interior/Furniture/',count:2,fingerprint:'x',files:[
 {name:'fragments/nl/packages/demo-terrace-and-sun.html',size:128},
 {name:'fragments/no/packages/demo-terrace-and-sun.html',size:128},
 {name:'images/package-123/hero.webp',size:1113},
 {name:'wset-furniture-catalog.json',size:890}]});
 window.wsetServerWorkspace.mount(document.getElementById('target'),'test');
 }''')
 page.wait_for_timeout(1000)
 def state():
  return page.evaluate('''() => ({local:document.querySelector('[data-panel="local"] [data-path]').value,remote:document.querySelector('[data-panel="remote"] [data-path]').value,locRows:[...document.querySelectorAll('[data-panel="local"] tbody tr')].map(r=>r.innerText.trim()),remRows:[...document.querySelectorAll('[data-panel="remote"] tbody tr')].map(r=>r.innerText.trim())})''')
 s=state();print('ROOT',s)
 assert any('fragments' in i for i in s['locRows']) and not any('fragments/nl/packages' in i for i in s['locRows'])
 page.locator('[data-panel="local"] tbody tr').filter(has_text='fragments').dblclick(); s=state();print('LOCAL FRAGMENTS',s['local'],s['locRows']);assert s['local'].endswith('/fragments')
 page.locator('[data-panel="local"] tbody tr').filter(has_text='nl').dblclick(); page.locator('[data-panel="local"] tbody tr').filter(has_text='packages').dblclick();s=state();print('LOCAL PACKAGES',s['local'],s['locRows']);assert s['locRows']==['demo-terrace-and-sun.html\t128 B\t—'] or any('demo-terrace-and-sun.html' in r for r in s['locRows'])
 page.locator('[data-panel="local"] [data-fm="back"]').click();assert state()['local'].endswith('/fragments/nl')
 page.locator('[data-panel="local"] [data-fm="forward"]').click();assert state()['local'].endswith('/fragments/nl/packages')
 page.locator('[data-panel="local"] [data-fm="parent"]').click();assert state()['local'].endswith('/fragments/nl')
 page.locator('[data-panel="remote"] tbody tr').filter(has_text='fragments').dblclick();page.wait_for_timeout(300);s=state();print('REMOTE FRAGMENTS',s['remote'],s['remRows']);assert s['remote'].endswith('/fragments') and any('nl' in r for r in s['remRows'])
 # The same prepared tree behavior must apply to both property modules.
 for kind in ('Existing','New'):
  page.evaluate('''kind => window.wsetServerWorkspace.showPublicationPreview('test',{kind,prefix:'storage/imports/'+kind+'/',count:1,fingerprint:'property-test',files:[{name:'images/property-42/gallery/front.jpg',size:512},{name:'wset-egne-boliger.xml',size:300}]})''',kind)
  page.wait_for_timeout(250)
  s=state();print(kind+' ROOT',s['local'],s['locRows'])
  assert s['local'].endswith(kind) and any('images' in r for r in s['locRows'])
  assert not any('images/property-' in r for r in s['locRows'])
  page.locator('[data-panel="local"] tbody tr').filter(has_text='images').dblclick()
  assert state()['local'].endswith(kind+'/images')
 assert not errors,errors
 print('PASS BROWSER: Furniture, Existing, New folders; back/forward/up; remote browse; no JS errors')
 browser.close()
