"""Chromium acceptance: real MP4/WebM frames, cache and UI.
The environment blocks file/loopback browser navigation; fixture media transport
is substituted with data URIs. IPC is mocked, but the Chromium decoder and
Node disk cache implementation are real. HTTP is tested independently.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import json,re,os,subprocess,shutil,base64,zipfile
root=Path(__file__).resolve().parents[1];ui=root/'designer/ui'
node=r'''import {readFile} from 'node:fs/promises';import {migrateProjectForDesigner} from './designer/core/project-migrations.mjs';import {startDesignerPreview} from './designer/core/preview-server.mjs';import {readMediaCatalog} from './designer/core/media-catalog.mjs';const root=process.argv[1],site=migrateProjectForDesigner(JSON.parse(await readFile('tests/fixtures/website-seed.json','utf8')));const server=await startDesignerPreview({getRoot:()=>root,getSite:()=>site});console.log(JSON.stringify({site,previewBase:server.url,videoThumbnailToken:server.videoThumbnailToken,items:await readMediaCatalog(site,root)}));'''
html=(ui/'index.html').read_text();html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]+>','',html);html=re.sub(r'<script src="[^"]+" defer></script>','',html)
for css in ui.glob('*.css'):html=html.replace(f'<link rel="stylesheet" href="./{css.name}">','<style>'+css.read_text()+'</style>')
with TemporaryDirectory(prefix='wset34-browser-') as tmp:
 folder=Path(tmp);assets=folder/'project/public/assets/videos';assets.mkdir(parents=True)
 for name,ext in [('Modern_Mediterranean_villa_very_long_name_1234567890','mp4'),('Coastal_property','webm')]:shutil.copyfile(root/f'tests/fixtures/preview-test.{ext}',assets/f'{name}.{ext}')
 if os.environ.get('WSET_TEST_DYNAMIC_ZIP'):
  with zipfile.ZipFile(os.environ['WSET_TEST_DYNAMIC_ZIP']) as z:
   (assets/'Coastal_property.webm').write_bytes(z.read('public/assets/videos/hero-motion.webm'))
  print('Using actual template hero-motion.webm plus MP4 test fixture.',flush=True)
 (assets/'broken.mp4').write_bytes(b'not a video')
 server=subprocess.Popen(['node','--input-type=module','-e',node,str(folder/'project')],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
 try:
  payload=json.loads(server.stdout.readline());state={'root':str(folder/'project'),'projectId':'fixture','projectSession':'session1','site':payload['site'],'previewBase':payload['previewBase'],'videoThumbnailToken':payload['videoThumbnailToken'],'dirty':False,'canUndo':False,'canRedo':False,'report':{'ok':True,'warnings':[],'errors':[]}}
  file=folder/'editor.html';file.write_text(html)
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);context=b.new_context(viewport={'width':1440,'height':900});pg=context.new_page();errors=[];requests=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.expose_function('cacheCall',lambda request: json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {videoThumbnailCache} from './designer/core/video-thumbnail-cache.mjs';const [dataRoot,projectRoot,raw]=process.argv.slice(1);console.log(JSON.stringify(await videoThumbnailCache({dataRoot,projectRoot,request:JSON.parse(raw)})));",str(folder),state['root'],json.dumps(request)],cwd=root,text=True)))
   media_data={f.name:'data:video/'+('mp4' if f.suffix=='.mp4' else 'webm')+';base64,'+base64.b64encode(f.read_bytes()).decode() for f in assets.iterdir()}
   def boot():
    pg.goto('about:blank');pg.set_content(html);pg.evaluate('''({state,items,mediaData})=>{const storage=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});window.decodedRequests=[];const descriptor=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');Object.defineProperty(HTMLMediaElement.prototype,'src',{...descriptor,set(v){if(v.includes('?thumbnail=')){window.decodedRequests.push(v);const key=v.split('?')[0].split('/').pop();return descriptor.set.call(this,mediaData[key]);}return descriptor.set.call(this,v);}});let opened=false;window.items=items;window.cbpm={state:async()=>opened?state:null,onExportProgress:()=>{},recentProjects:async()=>[{root:state.root,name:state.site.brand.displayName}],openRecent:async()=>{opened=true;return state},mediaList:async()=>window.items,videoThumbnail:async request=>window.cacheCall(request),propertyRemoteStatus:async()=>({connected:false}),propertyLocalCatalog:async()=>({records:[],files:[],errors:[],page:1,total:0,pages:1,allTotal:0}),templateTexts:async()=>[],assistantModuleStatus:async()=>null,health:async()=>({metrics:{pages:{active:7,total:8,hidden:1},properties:{count:0,files:0},languages:{active:11,total:10,translated:10},media:{count:0}},issues:[],areas:[],languages:[],export:{status:'Ikke generert'},validity:{ok:true}}),languageEntries:async()=>({entries:[],report:{translated:0,total:0,missing:[],complete:true}})};const frame=document.getElementById('site-preview');Object.defineProperty(frame,'src',{set(v){window.previewUrl=v;queueMicrotask(()=>{frame.dispatchEvent(new Event('load'));window.dispatchEvent(new MessageEvent('message',{origin:state.previewBase,source:frame.contentWindow,data:{kind:'wset-preview-ready',href:v}}))})},get(){return window.previewUrl||''}});}''',{'state':state,'items':payload['items'],'mediaData':media_data})
    for name in ['workspace-kpi.js','app-i18n.js','property-drafts.js','property-manager.js','language-workspace.js','confirmation-dialog.js','video-thumbnails.js','app.js']:pg.evaluate((ui/name).read_text())
    pg.evaluate("document.dispatchEvent(new Event('DOMContentLoaded'))");pg.locator('[data-library-root]').wait_for(timeout=8000);pg.locator('[data-library-root]').click();pg.locator('[data-sidebar-section=home-hero]').wait_for(timeout=3000);pg.locator('[data-area=media]').click();pg.locator('[data-mw-category=video]').click();pg.locator('.mw-video-tile').first.wait_for()
   boot();pg.wait_for_function("document.querySelectorAll('.mw-video-thumb.has-frame').length===2",timeout=25000);pg.wait_for_function("document.querySelectorAll('.mw-video-thumb.frame-unavailable').length===1",timeout=15000)
   assert pg.locator('.mw-video-tile').count()==3;assert pg.locator('.mw-video-duration:not([hidden])').count()==2;assert pg.locator('.mw-video-thumb.has-frame img').evaluate_all('els=>els.every(e=>e.naturalWidth>0&&e.src.startsWith("data:image/jpeg;base64,"))');assert pg.locator('.mw-video-tile video').count()==0
   print('PASS: actual MP4 and WebM decoded to JPEG; duration; invalid MP4 fallback; no autoplay video elements in cards.',flush=True)
   for width in [1600,1366,1200,1040]:
    pg.set_viewport_size({'width':width,'height':900});pg.wait_for_timeout(100);sizes=pg.locator('.mw-video-tile').evaluate_all('els=>els.map(e=>[e.offsetWidth,e.offsetHeight])');assert len(set(tuple(s) for s in sizes))==1,(width,sizes);assert pg.locator('#media-workspace').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),width
   pg.set_viewport_size({'width':1440,'height':900});pg.locator('.mw-video-tile').filter(has_text='Modern_Mediterranean').click();assert pg.locator('.mw-detail video').is_visible();pg.locator('[data-mw-action=close-detail]').click();pg.locator('[data-mw-view=list]').click();assert pg.locator('.mw-video-thumb.has-frame').count()==2;pg.locator('[data-mw-view=grid]').click();assert pg.locator('.mw-video-thumb.has-frame').count()==2
   if os.environ.get('WSET_SCREENSHOT'):
    pg.locator('#toast').wait_for(state='hidden',timeout=8000);pg.screenshot(path=os.environ['WSET_SCREENSHOT'])
   print('PASS: equal cards at 4 widths, grid/list switch and existing details player.',flush=True)
   assert len(list((folder/'video-thumbnails-v1').glob('*.json')))==2
   boot();pg.wait_for_function("document.querySelectorAll('.mw-video-thumb.has-frame').length===2",timeout=10000);requests=pg.evaluate('window.decodedRequests');assert not any('Modern_Mediterranean' in r or 'Coastal_property' in r for r in requests),requests
   print('PASS: persistent disk cache reused after page reload without fetching valid video bytes.',flush=True)
   assert not errors,errors;b.close()
 finally:server.terminate();server.wait(timeout=5)
