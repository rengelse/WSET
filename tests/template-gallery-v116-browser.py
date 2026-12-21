"""Scoped gallery density and conditional feedback regression, simulated IPC.
Optional real archives in WSET_TEST_GALLERY_DIR supply the card covers only.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64, json, os, zipfile
ui=Path(__file__).resolve().parents[1]/'designer/ui'
items=[]; images={}
png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+lmP8AAAAASUVORK5CYII='
names=['Cinematic Estates','Coastal Lifestyle','Dynamic Real Estate','Exclusive Living','Interactive Property','Mediterranean Editorial','Mediterranean Premium','Nordic Modern','Professional Services','Property Explorer']
for i,name in enumerate(names):
    template={'id':'property.'+name.lower().replace(' ','-'),'name':name,'category':'property','subcategory':'property-management','templateVersion':'1.0.0'}
    items.append({'key':str(i),'digest':str(i),'template':template,'supported':True,'previews':['desktop']});images[str(i)]={'desktop':png}
if os.environ.get('WSET_TEST_GALLERY_DIR'):
    root=Path(os.environ['WSET_TEST_GALLERY_DIR'])
    for path in root.glob('*.zip'):
        try:
            with zipfile.ZipFile(path) as z:
                t=json.loads(z.read('project/template.json'))
                image=z.read('project/template-previews/desktop.png')
            if t['name'] not in names: continue
            index=names.index(t['name']);old=items[index]
            # Use the latest gallery-ready variants for 01, 02 and 09.
            if old['template']['templateVersion']!='1.0.0' and t['templateVersion']=='1.0.0': continue
            old['template']=t;images[str(index)]={'desktop':'data:image/png;base64,'+base64.b64encode(image).decode()}
        except (KeyError,ValueError,zipfile.BadZipFile): pass
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('WSET_TEST_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    page=b.new_page(viewport={'width':1600,'height':950});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<div style="padding:24px;background:#f1f5fa"><main id="host" style="width:1340px;max-width:100%"></main></div>')
    for n in ['style.css','template-gallery.css']: page.add_style_tag(content=(ui/n).read_text())
    page.evaluate((ui/'template-gallery.js').read_text())
    page.evaluate('''({items,images})=>{let mode='current';const active=items[0].template;const next={...items[0],key:'next',template:{...active,templateVersion:'2.0.0'}};window.setMode=m=>{mode=m};window.calls=[];window.wsetTemplateCompatibility={open:o=>calls.push(['compatibility',o.entry.key,o.intent]),openBackups:()=>calls.push(['backups']),close:()=>{}};const api={templateLibraryList:async()=>{if(mode==='error')throw Error('Test scan failed');return {root:'D:/WSET/Templates',items:mode==='available'?[next,...items]:items,activeTemplate:active,activeUpdate:{status:mode,installed:active.templateVersion,recommended:mode==='available'?next:null,newerKeys:mode==='available'?['next']:[],exactConflict:mode==='conflict'},issues:mode==='conflict'?['Test conflict']:[]}},templateLibraryPreviews:async k=>images[k]||images['0'],templateLibraryImport:async()=>{calls.push(['import']);return {}},workspaceReveal:async k=>calls.push(['folder',k]),templateCompatibility:async()=>({}),templateBackups:async()=>[]};window.wsetTemplateGallery.mount(document.querySelector('#host'),{api,create:e=>calls.push(['create',e.key]),hasProject:()=>true,applySwitch:()=>{}})}''',{'items':items,'images':images})
    page.wait_for_function("document.querySelectorAll('.tg-cover img').length===10")
    gallery=page.locator('.tg-gallery');assert gallery.locator('.tg-path').count()==0
    assert 'automatisk synkronisering' not in gallery.inner_text();assert 'Utforsk designene' not in gallery.inner_text();assert 'property-management' not in gallery.inner_text()
    assert not gallery.locator('.tg-update-notice').is_visible();assert not gallery.locator(':scope > .tg-status').is_visible()
    for width,columns in [(1340,4),(1100,4),(920,3),(650,2),(350,1)]:
        page.locator('#host').evaluate('(e,w)=>e.style.width=w+"px"',width)
        actual=gallery.locator('.tg-grid').evaluate('(e)=>getComputedStyle(e).gridTemplateColumns.split(" ").length');assert actual==columns,(width,actual)
        assert gallery.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1'),width
        assert gallery.locator('.tg-cover').first.evaluate('(e)=>Math.abs(e.clientWidth/e.clientHeight-1.6)<.03')
    page.locator('#host').evaluate('(e)=>e.style.width="1340px"')
    if os.environ.get('WSET_TEST_GALLERY_SCREENSHOT'): page.screenshot(path=os.environ['WSET_TEST_GALLERY_SCREENSHOT'])
    page.get_by_role('button',name='Forhåndsvis',exact=True).first.click();page.locator('.tg-preview-image img').wait_for();page.get_by_role('button',name='Lukk',exact=True).click();page.locator('.tg-preview').wait_for(state='detached')
    page.get_by_role('button',name='Bruk mal',exact=True).first.click();page.wait_for_function("calls.some(c=>c[0]==='create')")
    page.get_by_role('searchbox').fill('Coastal');assert gallery.locator('.tg-card').count()==1;page.get_by_role('searchbox').fill('')
    page.get_by_role('button',name='Åpne malmappe').click();page.wait_for_function("calls.some(c=>c[0]==='folder')")
    page.get_by_role('button',name='Importer mal-ZIP').click();page.wait_for_function("calls.some(c=>c[0]==='import')")
    assert page.get_by_role('button',name='Tilbakefør mal').count()==0;assert ['backups'] not in page.evaluate('calls')
    def sync(mode):
        page.evaluate('setMode',mode);page.get_by_role('button',name='Synkroniser',exact=True).click()
    sync('available');gallery.locator('.tg-update-notice').wait_for();gallery.locator('.tg-update-notice').get_by_role('button',name='Kontroller oppdatering').click();assert ['compatibility','next','update'] in page.evaluate('calls')
    sync('conflict');gallery.locator('.tg-update-notice').get_by_text('Versjonskonflikt i biblioteket.',exact=False).wait_for();gallery.locator('.tg-issues').wait_for()
    sync('error');gallery.locator(':scope > .tg-status').get_by_text('Test scan failed').wait_for()
    sync('current');gallery.locator('.tg-update-notice').wait_for(state='hidden');gallery.locator(':scope > .tg-status').wait_for(state='hidden');assert not errors,errors
    b.close();print('PASS: compact 4/3/2/1-column gallery, cover aspect ratio, no routine metadata, preview, create, search, folder/import, absent rollback UI, update, conflict and error recovery.')
