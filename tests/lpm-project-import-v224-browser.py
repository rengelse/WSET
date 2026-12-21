from pathlib import Path
from playwright.sync_api import sync_playwright
import tempfile,subprocess,json,re,base64,os,zipfile,hashlib,io
root=Path(os.environ['LPM_SOURCE']).resolve()
entry=Path(os.environ['ULS_ENTRY']).resolve()
actual=Path(os.environ['WSET_PROJECT_ZIP']).resolve()
with tempfile.TemporaryDirectory() as d:
    data=Path(d)/'server';home=Path(d)/'manager'
    def cli(cmd):return subprocess.check_output(['node',str(entry),cmd,'--data-dir',str(data)],text=True)
    account=re.search(r'(admin@ulm\.local)\r?\n([^\r\n]+)',cli('setup'));assert account
    server=subprocess.Popen(['node',str(entry),'start','--data-dir',str(data)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
    while True:
        line=server.stdout.readline()
        if not line:raise RuntimeError('Server did not start')
        if 'Server aktiv:' in line:break
    proc=subprocess.Popen(['node',str(root/'tests/controller-bridge.cjs'),str(home)],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
    def call(method,args):
        proc.stdin.write(json.dumps(dict(method=method,args=args))+'\n');proc.stdin.flush();return json.loads(proc.stdout.readline())
    try:
        token=call('admin',['login',{'email':account[1],'password':account[2]},''])['data']['data']['token']
        def api(action,inp={}):
            r=call('admin',[action,inp,token])['data'];assert r['ok'],r;return r['data']
        api('lm.program.import',json.loads((root/'examples/program-manifest.json').read_text()) | {'id':'wset','name':'WSET Editor'})
        c=api('lm.customer.set',{'name':'CB1'});api('lm.customer.set',{'name':'Annen kunde'})
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1500,'height':920});page.set_default_timeout(20000);errs=[];page.on('pageerror',lambda x:errs.append(str(x)));page.on('dialog',lambda x:x.accept());page.expose_function('bridgeCall',call)
            page.evaluate("()=>{window.ulmDesktop={};for(const m of ['status','test','configure','admin'])window.ulmDesktop[m]=async(...a)=>{const r=await window.bridgeCall(m==='test'?'testConnection':m,a);if(!r.ok)throw Error(r.error);return r.data}}")
            ui=root/'access-service/license-ui';html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>|<link[^>]*>|<script[^>]*></script>','',(ui/'index.html').read_text());html=html.replace('src="brand.png"','src="data:image/png;base64,'+base64.b64encode((ui/'brand.png').read_bytes()).decode()+'"');page.set_content(html);page.add_style_tag(content=(ui/'app.css').read_text());page.evaluate((ui/'app.js').read_text())
            page.locator('input[name=password]').fill(account[2]);page.get_by_role('button',name='Logg inn').click();page.get_by_role('heading',name='Lisenser per program').wait_for();page.get_by_role('button',name='Produkter',exact=True).click();page.get_by_role('button',name='WSET Editor – åpne produkt').click();page.get_by_role('tab',name='Prosjekter',exact=True).click()
            dialog=page.locator('#dialog');submit=dialog.get_by_role('button',name='Importer prosjekt',exact=True)
            def new_import():
                page.get_by_role('button',name='Importer prosjekt (ZIP)',exact=True).click();dialog.get_by_label('Kunde (eier)').select_option(c['id']);assert submit.is_disabled()
            def packages():return api('lm.snapshot')['programs'][0]['projectPackages']
            new_import()
            # Real chooser, not set_input_files alone: verifies the actual button opens it.
            with page.expect_file_chooser() as fc:dialog.get_by_role('button',name='Velg fil',exact=True).click()
            fc.value.set_files(str(actual));dialog.get_by_text('Costa Blanca test',exact=True).first.wait_for();dialog.get_by_text('Synthetic portable template · 8.0.0',exact=True).wait_for();dialog.get_by_text('2.4.7',exact=True).wait_for();assert submit.is_enabled();assert dialog.get_by_label('Prosjekt-ID',exact=True).count()==0
            page.screenshot(path=str(Path(d)/'project-import-v224.png'));submit.click();dialog.wait_for(state='hidden',timeout=120000)
            rows=packages();assert len(rows)==1,rows;row=rows[0];pid=row['id'];assert re.fullmatch(r'project-[a-f0-9]{32}',pid);assert row['name']=='Costa Blanca test';assert row['customer']==c['id'];assert row['versions'][0]['version']=='2.4.7';assert row['versions'][0]['released'];assert row['versions'][0]['sha256']==hashlib.sha256(actual.read_bytes()).hexdigest()
            # Repeat same archive: refuse a second project with same name and owner.
            new_import();dialog.get_by_label('Velg prosjektpakke').set_input_files(str(actual));dialog.get_by_text('2.4.7',exact=True).wait_for();submit.click();dialog.get_by_text('Kunden har allerede et prosjekt med dette navnet.',exact=False).wait_for();assert len(packages())==1;dialog.get_by_role('button',name='Avbryt').click()
            # Invalid file then replace by drag and drop; new version with explicit projectVersion.
            page.get_by_role('button',name='Costa Blanca test',exact=True).click();dialog.get_by_role('button',name='Importer ny versjon',exact=True).click();dialog.get_by_label('Velg prosjektpakke').set_input_files({'name':'broken.zip','mimeType':'application/zip','buffer':b'not a zip'});dialog.get_by_text('Velg en ZIP-fil på maks. 64 MiB.',exact=True).wait_for();assert submit.is_disabled()
            meta=json.loads(zipfile.ZipFile(actual).read('wset-project.json'));meta['projectVersion']='2.4.8';buf=io.BytesIO()
            with zipfile.ZipFile(buf,'w',compression=zipfile.ZIP_DEFLATED) as z:z.writestr('wset-project.json',json.dumps(meta));z.writestr('project/content.json','{}')
            content=base64.b64encode(buf.getvalue()).decode();page.evaluate('''b=>{const dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'next.zip',{type:'application/zip'}));document.querySelector('#dialog .package-drop172').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));}''',content)
            dialog.get_by_text('2.4.8',exact=True).wait_for();assert dialog.get_by_text(pid,exact=True).count()==1;assert submit.is_enabled();submit.click();dialog.wait_for(state='hidden');rows=packages();assert len(rows)==1 and rows[0]['id']==pid;assert {v['version'] for v in rows[0]['versions']}=={'2.4.7','2.4.8'};assert next(v for v in rows[0]['versions'] if v['version']=='2.4.8')['released']
            page.screenshot(path=str(Path(d)/'projects-v224.png'));assert not errs,errs;b.close()
        print('PASS: actual synthetic WSET export ZIP, real file chooser, manifest name and template, explicit 2.4.7, generated ID, original SHA-256, automatic release, duplicate prevention, invalid ZIP, drag/drop DEFLATE metadata, version update same ID, no browser errors. Real standalone ULS v1.0.1.')
    finally:
        proc.terminate();proc.wait(timeout=10)
        cli('stop');server.wait(timeout=10)
