"""Real browser media setting verification using the template's actual WebM and CSS."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, subprocess, os, base64, zipfile
root=Path(__file__).resolve().parents[1]
zip_path=os.environ['WSET_TEST_CINEMATIC_ZIP']
with zipfile.ZipFile(zip_path) as z:
    src='data:video/webm;base64,'+base64.b64encode(z.read('public/assets/videos/hero-motion.webm')).decode()
    css=z.read('public/styles.css').decode()
assets=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {mediaScript,mediaCss} from './designer/core/universal-media.mjs';console.log(JSON.stringify({mediaScript,mediaCss}))"],cwd=root,text=True))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for width in [390,1280]:
        page=b.new_page(viewport={'width':width,'height':800});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<html><head></head><body><div class="hero" data-dynamic-hero="true" data-wset-media-rate="0.75" data-wset-media-fit="contain" data-wset-media-focus="bottom-right" data-wset-media-overlay="25"><img class="hero-image"><video muted loop playsinline class="dynamic-video"></video></div></body></html>')
        page.add_style_tag(content=css+'\n'+assets['mediaCss']);page.add_script_tag(content=assets['mediaScript'])
        page.evaluate('(src)=>{const v=document.querySelector("video");v.src=src;v.play();}',src)
        page.wait_for_function('document.querySelector("video").currentTime>0',timeout=10000)
        result=page.evaluate('''()=>{const v=document.querySelector('video'),style=getComputedStyle(v);return {rate:v.playbackRate,defaultRate:v.defaultPlaybackRate,fit:style.objectFit,focus:style.objectPosition,filter:style.filter,paused:v.paused}}''')
        assert result=={'rate':0.75,'defaultRate':0.75,'fit':'contain','focus':'100% 100%','filter':'brightness(0.75)','paused':False},result
        assert not errors,errors
        page.close();print('PASS actual template WebM and computed CSS at width',width,result,flush=True)
    b.close()
