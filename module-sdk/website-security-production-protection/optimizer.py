"""Conservative copy-only production optimizer. Never deploys or executes website code."""
from __future__ import annotations
import argparse, collections, hashlib, html, json, os, posixpath, re, shutil, stat, subprocess, sys, tempfile, zipfile
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, unquote, quote
from private_guard import audit_pair
from audit import audit_local, safe_name, MAX_FILES, MAX_TEXT, timestamp, PageParser

MAX_BYTES=2*1024**3
MANIFEST='cbpm-publication-manifest.json'
MARKERS={MANIFEST,'wset-publication-manifest.json','publication-manifest.json'}
SHA=lambda b:hashlib.sha256(b).hexdigest()
def file_hash(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()
class OptimizationError(ValueError): pass

def is_link(p):
    s=p.lstat();return stat.S_ISLNK(s.st_mode) or bool(getattr(s,'st_file_attributes',0)&0x400)

def copy_public(source,dest):
    seen=set();total=0;count=0
    def write(n,size,reader):
        nonlocal total,count
        if not safe_name(n) or any(re.fullmatch(r'(?i)(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?',p) or any(c in p for c in '<>"|?*') for p in n.split('/')):raise OptimizationError('Utrygg filsti')
        if n.casefold() in seen:raise OptimizationError('Duplikat i pakken')
        seen.add(n.casefold());total+=size;count+=1
        if total>MAX_BYTES or count>MAX_FILES:raise OptimizationError('Pakkegrense overskredet')
        p=dest/n;p.parent.mkdir(parents=True,exist_ok=True)
        with reader() as r,p.open('xb') as w:
            left=size
            while left:
                chunk=r.read(min(left,1024*1024))
                if not chunk:raise OptimizationError('Ufullstendig fil')
                w.write(chunk);left-=len(chunk)
            if r.read(1):raise OptimizationError('Filstørrelsen endret seg')
    if is_link(source):raise OptimizationError('Inndata må ikke være en lenke')
    if source.is_dir():
        roots=[source/n for n in ('www','public','public_html') if (source/n).is_dir()]
        if len(roots)>1:raise OptimizationError('Velg én offentlig webrot')
        root=roots[0] if roots else source
        if is_link(root):raise OptimizationError('Webrot må ikke være en lenke')
        for base,dirs,files in os.walk(root,followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
            for n in dirs+files:
                p=Path(base)/n
                if is_link(p):raise OptimizationError('Lenke i pakke: '+n)
                if n in files:
                    s=p.stat()
                    if not stat.S_ISREG(s.st_mode):raise OptimizationError('Ikke en vanlig fil')
                    write(p.relative_to(root).as_posix(),s.st_size,lambda p=p:p.open('rb'))
    elif source.suffix.lower()=='.zip' and not source.name.upper().startswith('02-UTENFOR'):
        with zipfile.ZipFile(source) as z:
            if len(z.infolist())>MAX_FILES:raise OptimizationError('For mange ZIP-oppføringer')
            for i in z.infolist():
                if not safe_name(i.filename.rstrip('/')) or stat.S_ISLNK(i.external_attr>>16):raise OptimizationError('Utrygg ZIP-oppføring')
                if not i.is_dir():write(i.filename,i.file_size,lambda i=i:z.open(i))
    else:raise OptimizationError('Velg offentlig mappe eller ZIP')
    if not any((dest/n).is_file() for n in ('index.html','index.php')):raise OptimizationError('Ingen offentlig rot-index')
    return total

def files(root):return sorted(p for p in root.rglob('*') if p.is_file())
def read_text(p):
    if p.stat().st_size>MAX_TEXT:raise OptimizationError('Tekstfil over størrelsesgrensen: '+p.name)
    return p.read_bytes().decode('utf-8-sig')

# Only ordinary attributes with quoted values are eligible. Preserve all other bytes.
ATTR=re.compile(r'''(?P<space>\s+)(?P<name>[^\s=/>]+)(?:\s*=\s*(?P<val>"[^"]*"|'[^']*'|[^\s>]+))?''')
def compact_tag(raw):
    start=re.match(r'<[A-Za-z][\w:.-]*',raw)
    if not start:return raw
    i=start.end();parts=[raw[:i]]
    while i<len(raw):
        tail=raw[i:]
        if re.fullmatch(r'\s*/?>',tail):return ''.join(parts)+(' />' if tail.strip()=='/>' and tail[0].isspace() else tail.strip())
        m=ATTR.match(raw,i)
        if not m:return raw
        name,val=m['name'],m['val']
        if not re.fullmatch(r'[A-Za-z_:][A-Za-z0-9_.:-]*',name) or (val is not None and val[0] not in '\"\''):return raw
        parts.append(' '+name+('='+val if val is not None else ''));i=m.end()
    return raw

class Page(HTMLParser):
    def __init__(self,text):
        super().__init__(convert_charrefs=True);self.text=text;self.tags=[];self.base=False;self.inline_csp=False;self.raw_context=None;self.line_offsets=[0]
        for m in re.finditer('\n',text):self.line_offsets.append(m.end())
        self.feed(text);self.close()
    def handle_starttag(self,tag,attrs):
        if self.raw_context:return
        if tag in ('textarea','title','xmp','iframe','noembed','noframes','plaintext'):
            self.raw_context=tag
        line,col=self.getpos();pos=self.line_offsets[line-1]+col;raw=self.get_starttag_text();a=dict(attrs)
        if tag=='base':self.base=True
        if tag=='meta' and (a.get('http-equiv') or '').lower()=='content-security-policy':self.inline_csp=True
        self.tags.append((pos,pos+len(raw),tag,a,raw,len(a)==len(attrs)))
    def handle_endtag(self,tag):
        if self.raw_context==tag and tag!='plaintext':self.raw_context=None
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if self.raw_context==tag:self.raw_context=None

def local_path(page,url):
    if not url or '\\' in url:return None
    try:u=urlsplit(url)
    except ValueError:return None
    if u.scheme or u.netloc or u.query or u.fragment or not u.path:return None
    p=unquote(u.path)
    if p.startswith('/'):p=p.lstrip('/')
    else:p=posixpath.join(posixpath.dirname(page),p)
    p=posixpath.normpath(p)
    return p if safe_name(p) else None

def eligible(tag,a,unique):
    if not unique or 'integrity' in a:return None
    if tag=='link' and (a.get('rel') or '').lower()=='stylesheet':return 'href'
    if tag=='script' and a.get('src') and (a.get('type') or '').lower() in ('','text/javascript','application/javascript','module'):return 'src'
    return None

def change_attr(raw,key,url):
    # Match attributes through the tokenizer; never touch another attribute's value.
    start=re.match(r'<[A-Za-z][\w:.-]*',raw);i=start.end()
    while i<len(raw):
        m=ATTR.match(raw,i)
        if not m:break
        if m['name'].lower()==key:
            v=m['val']
            if not v or v[0] not in "\"'":return raw
            return raw[:m.start('val')]+v[0]+html.escape(url,quote=True)+v[0]+raw[m.end('val'):]
        i=m.end()
    return raw

def href_for(page,original,new):
    return '/'+quote(new,safe='/') if original.startswith('/') else quote(posixpath.relpath(new,posixpath.dirname(page) or '.'),safe='/')

def esbuild_path():
    base=Path(__file__).resolve().parent
    node=shutil.which('node')
    return [node,str(base/'minify.cjs')] if node and (base/'node_modules'/'esbuild'/'package.json').is_file() else None

def minify_asset(data,ext,tool):
    if not tool:return data
    # The adapter uses esbuild's parser; never evaluates input or walks import graphs.
    proc=subprocess.run([*tool,ext],input=data,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=30)
    if proc.returncode or not proc.stdout:raise OptimizationError('Minifisering feilet for '+ext+'; ingen ny pakke opprettet')
    return proc.stdout if len(proc.stdout)<len(data) else data

def js_rename_safe(data):
    # Conservative skip for module graphs, self-location, workers and dynamic code.
    return not re.search(rb'\b(?:import|export|currentScript|importScripts|Worker|SharedWorker|serviceWorker|eval)\b',data)

def optimize(source,output,*,require_minifier=False,keep_aliases=True,tool=None,private_source=None,preserve=()):
    source=Path(source).expanduser().absolute();output=Path(output).expanduser().absolute()
    if output.exists() or output.is_symlink():raise OptimizationError('Målmappen finnes allerede; velg en ny mappe')
    if source.is_dir() and (output.resolve().is_relative_to(source.resolve()) or source.resolve().is_relative_to(output.resolve())):raise OptimizationError('Velg mål utenfor inndata')
    if private_source is not None:
        private_path=Path(private_source).expanduser().resolve()
        if private_path.is_dir() and (output.resolve().is_relative_to(private_path) or private_path.is_relative_to(output.resolve())):raise OptimizationError('Velg mål utenfor privat inndata')
    if not output.parent.is_dir():raise OptimizationError('Målets overordnede mappe må finnes')
    tool=esbuild_path() if tool is None else tool
    if require_minifier and not tool:raise OptimizationError('Installer optimizer-avhengigheten med SETUP-OPTIMIZER.cmd')
    staging=Path(tempfile.mkdtemp(prefix='.wspp-stage-',dir=output.parent));root=staging/'www';root.mkdir()
    try:
        before_bytes=copy_public(source,root);before=audit_pair(root,private_source) if private_source is not None else audit_local(root)
        if before.get('publicationGate',{}).get('decision')=='BLOCK':raise OptimizationError('Privat pakkekontroll avviste inndata')
        if before['summary']['critical'] or before['summary']['high'] or before['coverage']['errors'] or before['coverage']['skippedTextFiles']:raise OptimizationError('Inndata har alvorlige funn eller ufullstendig audit. Analyser pakken først.')
        originals={p.relative_to(root).as_posix():p for p in files(root)}
        manifest=None
        if (root/MANIFEST).exists():
            manifest=json.loads(read_text(root/MANIFEST))
            if manifest.get('format')!=2 or not isinstance(manifest.get('files'),dict) or set(manifest['files'])!=set(originals)-{MANIFEST}:raise OptimizationError('Ukjent eller ufullstendig CBPM-manifest; optimalisering stoppet')
            for n,h in manifest['files'].items():
                if not safe_name(n) or file_hash(originals[n])!=h:raise OptimizationError('Inndata avviker fra publiseringsmanifest')
        if any(n in originals for n in MARKERS-{MANIFEST}):raise OptimizationError('Ukjent publiseringsmanifest; optimalisering stoppet')
        # Do not drop aliases for PHP/dynamic packages. Private server code is outside input.
        if not keep_aliases and any(PurePosixPath(n).suffix.lower() in ('.php','.asp','.aspx','.cgi','.json','.mjs') for n in originals if n not in MARKERS):raise OptimizationError('Fjerning av gamle adresser er kun støttet for en enkel statisk pakke')
        pages={};asset_data={};mapping={};bundle_map={};skips=[];counts=collections.Counter();used=collections.defaultdict(set)
        for n,p in originals.items():
            if p.suffix.lower() in ('.html','.htm'):
                txt=read_text(p);pages[n]=Page(txt)
            elif n not in preserve and p.suffix.lower() in ('.css','.js') and p.stat().st_size<=MAX_TEXT:
                asset_data[n]=p.read_bytes()
        def page_metrics(page_map):
            total=refs=0
            for n,page in page_map.items():
                if page.base:continue
                for _,_,tag,a,_,_ in page.tags:
                    key='src' if tag=='script' else 'href' if tag=='link' and (a.get('rel') or '').lower()=='stylesheet' else None
                    path=local_path(n,a.get(key) or '') if key else None
                    if path and (root/path).is_file():refs+=1;total+=(root/path).stat().st_size
            return {'references':refs,'bytes':total}
        metrics_before=page_metrics(pages)
        def emit(data,n,ext):
            parent=posixpath.dirname(n);new=posixpath.join(parent,SHA(data)[:20]+ext);p=root/new
            if p.exists() and p.read_bytes()!=data:raise OptimizationError('Hashkollisjon')
            if not p.exists():p.write_bytes(data)
            return new
        for n,page in pages.items():
            if page.base or page.inline_csp:continue
            for s,e,tag,a,raw,unique in page.tags:
                key=eligible(tag,a,unique)
                if not key:continue
                asset=local_path(n,a[key]);ext=PurePosixPath(asset or '').suffix.lower()
                if asset not in asset_data or (key=='href' and ext!='.css') or (key=='src' and ext!='.js'):continue
                data=asset_data[asset]
                if b'sourceMappingURL' in data:
                    skips.append({'path':asset,'reason':'Kildekartreferanse – beholdt i denne fasen'});continue
                if ext=='.js' and ((a.get('type') or '').lower()=='module' or not js_rename_safe(data)):
                    skips.append({'path':asset,'reason':'Modul eller dynamisk/self-relative JavaScript'});continue
                if change_attr(raw,key,'/test')==raw:continue
                if asset not in mapping:
                    mini=minify_asset(data,ext,tool);new=emit(mini,asset,ext);mapping[asset]=new;counts['minified']+=mini!=data
                used[n].add(asset)
        # Bundle consecutive plain CSS links only; same directory preserves relative URLs.
        for n,page in pages.items():
            if page.base or page.inline_csp:continue
            patches=[];i=0;tags=page.tags
            while i<len(tags):
                s,e,tag,a,raw,unique=tags[i];key=eligible(tag,a,unique);asset=local_path(n,a.get(key) or '') if key else None
                if asset not in used[n] or (key=='src' and (a.get('type') or '').lower()=='module') or (key and change_attr(raw,key,'/test')==raw):asset=None
                if key=='href' and asset in mapping and set(a)=={'rel','href'}:
                    group=[asset];end=e;j=i+1
                    while j<len(tags):
                        s2,e2,t2,a2,raw2,u2=tags[j];a_path=local_path(n,a2.get('href') or '')
                        if page.text[end:s2].strip() or eligible(t2,a2,u2)!='href' or set(a2)!={'rel','href'} or a_path not in mapping or a_path not in used[n] or change_attr(raw2,'href','/test')==raw2 or posixpath.dirname(a_path)!=posixpath.dirname(asset):break
                        group.append(a_path);end=e2;j+=1
                    if len(group)>1 and all(not re.search(rb'@(?:import|charset|namespace)\b|sourceMappingURL',asset_data[x],re.I) for x in group):
                        k=tuple(group)
                        if k not in bundle_map:
                            content=b'\n'.join((root/mapping[x]).read_bytes() for x in group);bundle_map[k]=emit(content,asset,'.css');counts['bundles']+=1
                        new=bundle_map[k];patches.append((s,end,change_attr(compact_tag(raw),'href',href_for(n,a['href'],new))));counts['bundled_links']+=len(group);i=j;continue
                if asset in mapping and key:
                    raw2=change_attr(raw,key,href_for(n,a[key],mapping[asset]));counts['rewritten']+=raw2!=raw;raw=raw2
                new=compact_tag(raw) if unique else raw
                if new!=page.text[s:e]:patches.append((s,e,new))
                i+=1
            if patches:
                text=page.text
                for s,e,new in reversed(patches):text=text[:s]+new+text[e:]
                if text!=page.text:(root/n).write_bytes(text.encode('utf-8'));counts['html_changed']+=1
        # Remove generated intermediates unused by final HTML. Original files are retained by default.
        final_html='\n'.join(read_text(root/n) for n in pages)
        for new in set(mapping.values())-set(bundle_map.values())-set(originals):
            if PurePosixPath(new).name not in final_html:(root/new).unlink();counts['intermediates_removed']+=1
        if not keep_aliases:
            # Explicit static-only mode: remove only old paths not textually referenced anywhere else.
            for old,new in mapping.items():
                needle=PurePosixPath(old).name.encode()
                if old==new:continue
                if any(needle in p.read_bytes() for p in files(root) if p!=root/old and p.name not in MARKERS and p.suffix.lower() in ('.html','.htm','.js','.css','.txt','.xml','.svg','.json')):continue
                (root/old).unlink();counts['aliases_removed']+=1
        if manifest is not None:
            manifest['files']={p.relative_to(root).as_posix():file_hash(p) for p in files(root) if p!=root/MANIFEST}
            (root/MANIFEST).write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        after=audit_pair(root,private_source) if private_source is not None else audit_local(root)
        if after.get('publicationGate',{}).get('decision')=='BLOCK':raise OptimizationError('Privat pakkekontroll avviste resultatet')
        # Compare exact missing-reference finding locations/counts and reject new serious findings.
        def findings(r):return collections.Counter((f['code'],f['path'],f['severity']) for f in r['findings'] if f['code']=='MISSING_ASSET' or f['severity'] in ('critical','high'))
        if findings(after)-findings(before) or after['coverage']['errors'] or after['coverage']['skippedTextFiles']:raise OptimizationError('Etterkontroll avviste optimalisert pakke')
        after_bytes=sum(p.stat().st_size for p in files(root));r={'schema':'wspp-optimization-v1','moduleVersion':'1.6.0','createdAt':timestamp(),'mode':'esbuild' if tool else 'offline-copy-hash-bundle','source':source.name,'output':'www','beforeBytes':before_bytes,'afterBytes':after_bytes,'beforeFiles':len(originals),'afterFiles':len(files(root)),'counts':dict(counts),'aliasesRetained':keep_aliases,'minifierAvailable':bool(tool),'assets':{k:v for k,v in mapping.items() if (root/v).is_file()},'bundles':[{'sources':list(k),'output':v} for k,v in bundle_map.items()],'skipped':list({(x['path'],x['reason']):x for x in skips}.values()),'auditBefore':before,'auditAfter':after,'limitations':['Originale adresser beholdes som standard for PHP og dynamiske referanser. Pakken kan bli større.','Ingen generell JS-bundling; dynamiske moduler og integritetsbeskyttede ressurser hoppes over.','Ingen omskriving av PHP, private filer, serverregler eller eksterne URL-er.','Ingen end-to-end funksjonsgaranti; test i nettleser og på staging før publisering.']}
        if not tool:r['limitations'].append('esbuild mangler: JS/CSS-minifisering ikke kjørt. HTML-attributter, hashing og konservativ CSS-bundling er utført.')
        r['pageResources']={'before':metrics_before,'after':page_metrics({n:Page(read_text(root/n)) for n in pages})}
        (staging/'optimization-report.html').write_text(optimization_html(r),encoding='utf-8')
        (staging/'optimization-report.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        with zipfile.ZipFile(staging/'01-WWW-OPTIMIZED.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
            for p in files(root):z.write(p,p.relative_to(root).as_posix())
        with zipfile.ZipFile(staging/'01-WWW-OPTIMIZED.zip') as z:
            if z.testzip():raise OptimizationError('ZIP-kontroll feilet')
        if output.exists():raise OptimizationError('Mål opprettet under kjøring')
        staging.rename(output);return r
    finally:
        if staging.exists():shutil.rmtree(staging)

def optimization_html(r):
    esc=lambda value:html.escape(str(value),quote=True)
    rows=''.join(f'<tr><td>{esc(k)}</td><td>{esc(v)}</td></tr>' for k,v in r['counts'].items())
    metrics=r.get('pageResources',{})
    return ('<!doctype html><html lang="nb"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      '<title>WSPP – optimaliseringsrapport</title><style>body{font:15px system-ui;background:#eef2f5;color:#20384a;margin:0;padding:32px}main{max-width:920px;margin:auto;background:white;padding:28px;border-radius:12px}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #dce3e9;text-align:left}pre{white-space:pre-wrap;overflow-wrap:anywhere}li{margin:8px 0}</style><main>'
      '<h1>Production Optimization · v1.6.0</h1><p>'+esc(r['source'])+' · '+esc(r['createdAt'])+'</p><h2>Modus: '+esc(r['mode'])+'</h2>'
      '<table><tr><th>Kontroll</th><th>Før</th><th>Etter</th></tr>'
      f'<tr><td>Offentlig pakke – byte</td><td>{r["beforeBytes"]:,}</td><td>{r["afterBytes"]:,}</td></tr><tr><td>Filer</td><td>{r["beforeFiles"]}</td><td>{r["afterFiles"]}</td></tr>'
      f'<tr><td>Direkte lokale JS/CSS-referanser (alle sider)</td><td>{metrics.get("before",{}).get("references",0)}</td><td>{metrics.get("after",{}).get("references",0)}</td></tr>'
      f'<tr><td>Sum refererte ressursbyte (uten cache)</td><td>{metrics.get("before",{}).get("bytes",0):,}</td><td>{metrics.get("after",{}).get("bytes",0):,}</td></tr></table>'
      '<h2>Utført</h2><table>'+rows+'</table><h2>Sikkerhetsaudit før og etter</h2><pre>'+esc(json.dumps({"before":r['auditBefore']['summary'],"after":r['auditAfter']['summary']},ensure_ascii=False,indent=2))+'</pre>'
      '<h2>Begrensninger</h2><ul>'+''.join('<li>'+esc(x)+'</li>' for x in r['limitations'])+'</ul><h2>Ressurskart</h2><pre>'+esc(json.dumps({"assets":r['assets'],"bundles":r['bundles'],"skipped":r['skipped']},ensure_ascii=False,indent=2))+'</pre></main></html>')

def main():
    p=argparse.ArgumentParser(description='WSPP Production Optimization');p.add_argument('source');p.add_argument('output');p.add_argument('--require-minifier',action='store_true');p.add_argument('--drop-static-aliases',action='store_true');p.add_argument('--private');a=p.parse_args()
    try:r=optimize(a.source,a.output,require_minifier=a.require_minifier,keep_aliases=not a.drop_static_aliases,private_source=a.private);print(json.dumps({k:r[k] for k in ('mode','beforeBytes','afterBytes','counts','limitations')},ensure_ascii=False));return 0
    except (OSError,ValueError,RuntimeError,zipfile.BadZipFile,subprocess.SubprocessError) as e:print('Optimalisering avbrutt: '+str(e),file=sys.stderr);return 1
if __name__=='__main__':sys.exit(main())
