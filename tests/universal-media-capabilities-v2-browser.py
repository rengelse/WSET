"""Browser test using actual template HTML/CSS/scripts and locally supplied test video."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess, json, os, base64
app=Path(__file__).resolve().parents[1]
result=json.loads(subprocess.check_output(['node','tests/universal-media-capabilities-v2-browser.mjs'],cwd=app,text=True))
media=result['mediaScript'];css=result['mediaCss'];video=(app/'tests/fixtures/preview-test.webm').read_bytes()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 for r in result['rows']:
  root=Path(r['root']);
  for width in [390,1280]:
   page=b.new_page(viewport={'width':width,'height':850}); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
   # Browser navigation is not required: inline actual public HTML/CSS/JS and supply
   # the one local WebM fixture as a data URI when the controller assigns its URL.
   def load(mode):
    html=r[mode].replace('<link rel="stylesheet" href="/styles.css">','<style>'+ (root/'public/styles.css').read_text()+'</style>').replace('<link rel="stylesheet" href="/assets/wset-media/settings.css">','<style>'+css+'</style>').replace('<script defer src="/assets/wset-media/settings.js"></script>','').replace('<script defer src="/site.js"></script>','')
    page.set_content(html,wait_until='domcontentloaded')
    page.evaluate("src=>{const d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');Object.defineProperty(HTMLMediaElement.prototype,'src',{...d,set(v){d.set.call(this,v==='/assets/videos/test.webm'?src:v)}})}",'data:video/webm;base64,'+base64.b64encode(video).decode())
    page.add_script_tag(content=media);page.add_script_tag(content=(root/'public/site.js').read_text())
   load('video')
   page.wait_for_function("document.querySelector('video.dynamic-video')?.currentTime>0",timeout=8000)
   state=page.evaluate('''()=>{const v=document.querySelector('video.dynamic-video'),i=v.parentNode.querySelector('img.hero-image'),a=v.getBoundingClientRect(),b=i.getBoundingClientRect();return {rate:v.playbackRate,loop:v.loop,muted:v.muted,rect:[a.x,a.y,a.width,a.height],image:[b.x,b.y,b.width,b.height]}}''')
   assert state['rate']==.75 and state['loop'] and state['muted'],(r['name'],width,state)
   assert max(abs(a-b) for a,b in zip(state['rect'],state['image']))<3,(r['name'],width,state)
   page.wait_for_function("getComputedStyle(document.querySelector('video.dynamic-video')).opacity==='1'")
   page.close();page=b.new_page(viewport={'width':width,'height':850});page.on('pageerror',lambda e:errors.append(str(e)));load('slideshow');page.wait_for_selector('.nordic-slide-controls',state='attached',timeout=5000);
   page.wait_for_function("document.querySelectorAll('.nordic-slide-controls').length===1 && document.querySelectorAll('img.nordic-slide').length>=1")
   assert page.locator('img.nordic-current').count()==1
   page.locator('.nordic-slide-controls button').nth(1).evaluate('(b)=>b.click()');assert page.locator('img.nordic-current.nordic-slide').count()==1
   assert not errors,(r['name'],width,errors)
   page.close();print('PASS',r['name'],width,'video playback, rate, geometry, slideshow controls',flush=True)
 b.close()
