"""Read-only public publication audit. No third-party dependencies."""
from __future__ import annotations
import argparse, datetime as dt, html, http.client, ipaddress, json, os, re, socket, ssl, stat, sys, zipfile
from pathlib import Path, PurePosixPath
from html.parser import HTMLParser
from urllib.parse import urlsplit, urljoin, unquote
from secret_rules import secret_matches, signature

def safe_label(value):
    # Never echo recognizable secret values embedded in path labels.
    value=str(value)
    for _,_,secret,_ in list(secret_matches(value)):
        value=value.replace(secret,'[skjult]')
    return value

VERSION='1.6.0'
MAX_FILES=25000
MAX_TEXT=8*1024*1024
MAX_TOTAL=128*1024*1024
TEXT_EXT={'.html','.htm','.js','.mjs','.cjs','.css','.json','.xml','.svg','.txt','.php','.ini','.yaml','.yml','.conf','.sql','.md','.map','.env','.ts','.tsx','.jsx','.csv','.log','.bak','.htaccess','.webmanifest','.properties','.toml','.ps1','.cmd','.sh','.php5','.phtml','.inc','.config','.xml','.ndjson'}
PRIVATE_DIRS={'app','storage','config','project','server','vendor','node_modules','imports','backups','backup','.git','.svn','logs','cbpm-private','assistant-private-staging','private-metadata','secrets','database','databases','private','reports'}
PRIVATE_EXT={'.sqlite','.sqlite3','.db','.sql','.pem','.key','.p12','.pfx','.zip','.tar','.gz','.7z','.bak','.old','.dump','.log','.bkp','.backup','.sqlite-wal','.sqlite-shm','.jks','.keystore','.kdbx','.rar','.tgz','.swp'}
SENSITIVE_NAMES={'website.json','config.php','config.local.php','analytics-config.php','composer.json','composer.lock','package.json','package-lock.json','module.json','credentials.json','id_rsa','id_ed25519','private-payload.php','cbpm-private-init.php','.npmrc','.netrc','.gitconfig','wp-config.php','auth.json','secrets.json','config.json','settings.local.json','web.config.bak'}
SEVERITIES=('critical','high','medium','low','info')

def timestamp(): return dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
def report(kind, target):
    return {'schema':'wspp-audit-v1','moduleVersion':VERSION,'createdAt':timestamp(),'kind':kind,'target':safe_label(target),'findings':[],'checks':{},'coverage':{},'limitations':[]}
def add(r, code, severity, path, message, recommendation, line=None):
    f={'code':code,'severity':severity,'path':safe_label(path),'message':message,'recommendation':recommendation}
    if line is not None:f['line']=line
    r['findings'].append(f)
def finish(r):
    r['findings'].sort(key=lambda f:(SEVERITIES.index(f['severity']),f['path'],f['code'],f.get('line',0)))
    r['summary']={s:sum(f['severity']==s for f in r['findings']) for s in SEVERITIES}
    r['assessment']='BLOCK_RECOMMENDED' if r['summary']['critical'] else 'REVIEW_REQUIRED' if any(r['summary'][s] for s in ('high','medium')) or any(v in ('incomplete','error') for v in r['checks'].values()) else 'NO_CRITICAL_FINDINGS_IN_SCOPE'
    return r

def safe_name(n):
    return bool(n and not n.startswith('/') and '\\' not in n and ':' not in n and not any(ord(c)<32 for c in n) and all(p not in ('','.','..') and not p.endswith((' ','.')) for p in n.rstrip('/').split('/')))

def scan_path(r,n):
    p=PurePosixPath(n); parts=[x.lower() for x in p.parts]; base=parts[-1]; ext=p.suffix.lower()
    if any(x in PRIVATE_DIRS for x in parts[:-1]) or base in SENSITIVE_NAMES or base=='.env' or base.startswith('.env.') or ext in PRIVATE_EXT or base.endswith(('.sqlite-wal','.sqlite-shm','.db-wal','.db-shm','~')):
        # Public compressed assets are normally .br, not .gz; a gzip may be a legitimate precompressed asset.
        sev='high' if ext=='.gz' and not any(x in PRIVATE_DIRS for x in parts[:-1]) else 'critical'
        add(r,'PRIVATE_PATH',sev,n,'Fil eller mappe samsvarer med et privat/development-mønster.','Flytt privat materiale utenfor webrot. Verifiser eventuelle legitime unntak.')
    if ext=='.map':add(r,'SOURCE_MAP','medium',n,'Offentlig kildekart kan inneholde original kildekode.','Behold kildekart privat.')
    if base in ('cbpm-publication-manifest.json','wset-publication-manifest.json','publication-manifest.json','wset-structured-webroot-v1.json') or base.endswith('files-to-remove.txt'):
        add(r,'PUBLIC_MANIFEST','medium',n,'Publiseringsmetadata ligger i offentlig pakke.','Behold manifestet lokalt eller privat; avklar avhengigheter før fjerning.')
    if ext in ('.ts','.tsx','.jsx','.vue','.astro'):
        add(r,'SOURCE_FILE','medium',n,'Utviklingskilde i offentlig pakke.','Publiser kun ferdig genererte ressurser.')
    if ext=='.xml' and not re.fullmatch(r'(?:sitemap(?:[-_][\w-]+)?|robots|browserconfig|feed|rss|atom)\.xml',base):
        add(r,'XML_REVIEW','medium',n,'XML-fil kan være en privat dataeksport.','Kontroller at filen er ment for offentlig distribusjon.')

class PageParser(HTMLParser):
    def __init__(self): super().__init__(convert_charrefs=True);self.refs=[];self.counts={};self.meta=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs); self.counts[tag]=self.counts.get(tag,0)+1
        if tag in ('script','img','video','audio','source','iframe') and a.get('src'): self.refs.append((tag,a['src']))
        if tag=='video' and a.get('poster'):self.refs.append(('poster',a['poster']))
        if tag=='link' and a.get('href') and set((a.get('rel') or '').lower().split())&{'stylesheet','modulepreload','preload','icon','manifest'}:self.refs.append(('link',a['href']))
        if tag=='meta' and (a.get('name') or '').lower()=='generator':self.meta.append('generator')

def scan_text(r,n,txt,refs):
    counts={}
    for code,pos,value,severity in secret_matches(txt):
        if counts.get(code,0)>=20:continue
        counts[code]=counts.get(code,0)+1
        add(r,code,severity,n,'Mulig hardkodet hemmelighet (verdi skjult).','Bekreft funnet lokalt; flytt hemmeligheten til privat serverkonfigurasjon og roter eksponerte nøkler.',txt.count('\n',0,pos)+1)
    if re.search(r'(?im)(?://[#@]|/\*[#@])\s*sourceMappingURL\s*=',txt):
        add(r,'SOURCE_MAP_REFERENCE','medium',n,'Referanse til kildekart i offentlig kode.','Fjern offentlige kildekart og referanser.')
    ext=PurePosixPath(n).suffix.lower()
    if ext in ('.js','.mjs','.css') and len(txt)>1500 and len(txt.splitlines())>30:
        add(r,'READABLE_ASSET','info',n,'Ressursen har mange linjer; kan være uminifisert.','Vurder minifisering; dette er ikke en sikkerhetsbarriere.')
    if ext in ('.html','.htm'):
        p=PageParser();p.feed(txt)
        if p.meta:add(r,'GENERATOR_META','low',n,'Generator-metadata er offentlig.','Fjern unødvendig utviklingsmetadata.')
        for tag,url in p.refs:refs.append((n,tag,url))

def read_zip_bounded(z,i,limit=MAX_TEXT+1):
    with z.open(i) as f:return f.read(limit)

def bounded_read(path,limit=MAX_TEXT+1):
    with open(path,'rb') as f:return f.read(limit)

def audit_local(target):
    target=Path(target).expanduser().absolute(); r=report('local',target.name); refs=[]; names=set(); exact=set(); count=0; total=0; skipped=0; scanned=0; errors=0; htaccess=None
    def process(n,size,reader):
        nonlocal count,total,skipped,scanned,errors,htaccess
        count+=1
        if count>MAX_FILES:raise RuntimeError('Filgrensen er nådd')
        if not safe_name(n):add(r,'UNSAFE_PATH','critical','[ugyldig filsti]','Utrygg filsti i pakken.','Ikke publiser pakken.');errors+=1;return
        if n.casefold() in names:add(r,'DUPLICATE_PATH','high',n,'Duplikat eller konflikt i store/små bokstaver.','Rett filnavn før publisering.');errors+=1;return
        names.add(n.casefold());exact.add(n);scan_path(r,n)
        ext=PurePosixPath(n).suffix.lower()
        try:
            prefix=reader(4096)
            sig=signature(prefix)
            if sig and ext not in PRIVATE_EXT:
                add(r,sig,'critical' if sig=='SQLITE_CONTENT' else 'high',n,'Filinnhold tyder på database eller arkiv uavhengig av filendelse.','Kontroller filtypen; privat materiale må ikke publiseres.')
        except (OSError,ValueError,RuntimeError,zipfile.BadZipFile,NotImplementedError):
            errors+=1;add(r,'UNREADABLE_FILE','high',n,'Filinnhold kunne ikke kontrolleres.','Kontroller filen lokalt.');return
        known_text=ext in TEXT_EXT or PurePosixPath(n).name.lower() in ('.htaccess','.env','.npmrc','.netrc')
        if not known_text:
            if not prefix:return
            if prefix.startswith((b'\xff\xfe',b'\xfe\xff')):known_text=True
            elif b'\x00' in prefix:return
            if not known_text:
                try:
                    sample=prefix.decode('utf-8-sig',errors='strict')
                    if any(ord(c)<32 and c not in '\t\n\r\f' for c in sample):return
                except UnicodeError:return

        if size>MAX_TEXT or total+size>MAX_TOTAL:
            skipped+=1;add(r,'SCAN_LIMIT','medium',n,'Tekstfil ikke innholdsskannet på grunn av størrelsesgrense.','Kontroller filen manuelt.');return
        try:
            data=reader();total+=len(data)
            if len(data)>MAX_TEXT:raise ValueError('Ikke støttet tekstformat')
            if data.startswith((b'\xff\xfe',b'\xfe\xff')):txt=data.decode('utf-16')
            else:
                if b'\x00' in data:raise ValueError('Ikke støttet tekstformat')
                txt=data.decode('utf-8-sig')
            scanned+=1
            scan_text(r,n,txt,refs)
            if n=='.htaccess':htaccess=txt
        except (OSError,UnicodeError,ValueError,RuntimeError,zipfile.BadZipFile,NotImplementedError):
            errors+=1;add(r,'UNREADABLE_TEXT','medium',n,'Tekstfil kunne ikke kontrolleres.','Kontroller filen manuelt.')
    def walk(root):
        nonlocal errors
        for base, dirs, files in os.walk(root,followlinks=False,onerror=lambda e: walk_error()):
            for name in list(dirs)+files:
                f=Path(base)/name;n=f.relative_to(root).as_posix()
                try:m=f.lstat();unsafe=stat.S_ISLNK(m.st_mode) or bool(getattr(m,'st_file_attributes',0)&0x400)
                except OSError:errors+=1;add(r,'UNREADABLE_PATH','medium',n,'Filsti utilgjengelig.','Kontroller tilgang.');continue
                if unsafe:
                    if name in dirs:dirs.remove(name)
                    errors+=1;add(r,'LINK','critical',n,'Symbolsk lenke/reparse point ikke fulgt.','Fjern lenken fra publiseringspakken.');continue
                if name in dirs:continue
                if not stat.S_ISREG(m.st_mode):errors+=1;add(r,'SPECIAL_FILE','high',n,'Ikke en vanlig fil.','Fjern fra publiseringspakken.');continue
                process(n,m.st_size,lambda limit=MAX_TEXT+1,f=f: bounded_read(f,limit))
    def walk_error():
        nonlocal errors
        errors+=1;add(r,'WALK_ERROR','medium','[mappe]','Mappe kunne ikke leses.','Kontroller tilgang.')
    try:
        if target.is_symlink() or bool(getattr(target.lstat(),'st_file_attributes',0)&0x400):raise ValueError('Roten må ikke være en lenke')
        if target.is_dir():
            candidates=[target/x for x in ('www','public','public_html') if (target/x).is_dir()]
            if len(candidates)>1:raise ValueError('Flere webrotmapper. Velg den konkrete offentlige mappen.')
            root=candidates[0] if candidates else target
            if root.is_symlink() or bool(getattr(root.lstat(),'st_file_attributes',0)&0x400):raise ValueError('Webrot er en lenke')
            r['coverage']['publicRoot']=root.name
            if not candidates and any((root/x).exists() for x in ('01-WWW.zip','02-UTENFOR-WWW.zip')):raise ValueError('Velg 01-WWW.zip direkte, ikke eksportmappen')
            walk(root)
        elif target.is_file() and target.suffix.lower()=='.zip':
            if target.name.upper().startswith('02-UTENFOR'):raise ValueError('Dette er den private pakken; velg 01-WWW.zip')
            with zipfile.ZipFile(target) as z:
                if len(z.infolist())>MAX_FILES:raise ValueError('For mange ZIP-oppføringer')
                for i in z.infolist():
                    n=i.filename.rstrip('/')
                    if not safe_name(n):errors+=1;add(r,'UNSAFE_PATH','critical','[ugyldig ZIP-sti]','Utrygg ZIP-sti.','Ikke publiser pakken.');continue
                    if stat.S_ISLNK(i.external_attr>>16):errors+=1;add(r,'LINK','critical',n,'ZIP inneholder symbolsk lenke.','Ikke publiser lenken.');continue
                    if i.is_dir():continue
                    process(n,i.file_size,lambda limit=MAX_TEXT+1,i=i:read_zip_bounded(z,i,limit))
        else:raise ValueError('Velg en offentlig mappe eller ZIP-fil')
    except (OSError,ValueError,RuntimeError,zipfile.BadZipFile) as e:
        errors+=1;add(r,'AUDIT_INCOMPLETE','high','[rot]','Audit avbrutt eller ugyldig inndata.','Velg en lesbar offentlig mappe eller 01-WWW.zip. Ved flere webrotmapper velg én.')
    if 'index.html' not in names and 'index.php' not in names:
        add(r,'NO_ROOT_INDEX','medium','[rot]','Ingen index.html eller index.php i valgt rot.','Bekreft at riktig offentlig pakke er valgt.');errors+=1
    if htaccess is None or not re.search(r'(?im)^\s*Options\s+.*-Indexes(?:\s|$)',htaccess):
        add(r,'INDEX_POLICY_UNKNOWN','medium','.htaccess','Ingen eksplisitt Options -Indexes funnet i rotfilen.','Kontroller effektiv serverkonfigurasjon; reglene kan ligge på webhotellet.')
    missing=set();external=set();checked=0
    for page,tag,url in refs:
        if not url or url.startswith(('#','data:','blob:')):continue
        try:
            u=urlsplit(urljoin('https://audit.invalid/'+page,url))
            if u.hostname!='audit.invalid':
                if u.hostname:external.add(u.hostname)
                continue
            if u.scheme!='https':continue
            path=unquote(u.path).lstrip('/')
            if not path:continue
            checked+=1
            if path not in exact and (path.rstrip('/')+'/index.html') not in exact and (page,path) not in missing:
                missing.add((page,path));add(r,'MISSING_ASSET','medium',page,'Lokal ressursreferanse mangler i pakken.','Kontroller referansen i denne siden (dynamiske serverruter kan være legitime).')
        except ValueError:continue
    r['checks']={'path_inventory':'incomplete' if errors else 'completed','text_scan':'incomplete' if errors or skipped else 'completed','local_references':'completed','server_permissions':'not_verified','api_authentication':'not_verified'}
    r['coverage'].update(files=count,textFilesScanned=scanned,textBytesScanned=total,skippedTextFiles=skipped,errors=errors,localReferencesChecked=checked,missingReferences=len(missing),externalHosts=sorted(external))
    r['limitations']=['Kun valgt offentlig pakke; private mapper, PHP-runtime og faktisk serverkonfigurasjon er ikke verifisert.','Heuristisk hemmelighetsskanning, ikke garanti mot alle hemmeligheter. Binære filer kontrolleres med utvalgte filsignaturer, ikke full innholdsskanning.','HTML-ressurser kontrolleres; dynamiske JS/CSS-referanser kontrolleres ikke.','Ingen filer er endret.']
    return finish(r)

def get_https(url, *, method="GET", invalid_bearer=False, status_only=False):
    if method not in ("GET","HEAD") or type(invalid_bearer) is not bool or type(status_only) is not bool or (method=="HEAD" and invalid_bearer):raise ValueError("Ugyldig kontrollmetode")
    u=urlsplit(url)
    if u.scheme!='https' or not u.hostname or u.username or u.password or u.port not in (None,443) or u.query or u.fragment:raise ValueError('Kun HTTPS på port 443 uten innlogging, query eller fragment')
    # Resolve once, only public addresses, and pin connection to an approved address while validating TLS for hostname.
    ips=socket.getaddrinfo(u.hostname,443,type=socket.SOCK_STREAM)
    if not ips or any(not ipaddress.ip_address(x[4][0]).is_global for x in ips):raise ValueError('Kun offentlige HTTPS-adresser')
    addr=ips[0][4][0];ctx=ssl.create_default_context()
    class Pinned(http.client.HTTPSConnection):
        def connect(self):
            raw=socket.create_connection((addr,443),timeout=8)
            try:self.sock=self._context.wrap_socket(raw,server_hostname=self.host)
            except BaseException:raw.close();raise
    c=Pinned(u.hostname,443,timeout=8,context=ctx)
    try:
        headers={'User-Agent':'WSPP/'+VERSION+' Website Audit','Accept':'*/*','Accept-Encoding':'identity','Connection':'close','Cache-Control':'no-cache'}
        if invalid_bearer:headers['Authorization']='Bearer wspp-invalid-'+os.urandom(32).hex()
        c.request(method,u.path or '/',headers=headers)
        response=c.getresponse();headers={k.lower():v for k,v in response.getheaders()};body=response.read(1024*1024+1) if method=="GET" and not status_only else b""
        return response.status,headers,body[:1024*1024],len(body)>1024*1024
    finally:c.close()

def audit_live(url, fetch=get_https):
    try:u=urlsplit(url);target=f'{u.scheme}://{u.hostname or ""}{u.path or "/"}'
    except ValueError:target='[ugyldig URL]'
    r=report('live',target);r['checks']={'https':'not_verified','headers':'not_verified','public_page':'not_verified','api_authentication':'not_verified','private_files':'not_verified'}
    try:
        u=urlsplit(url)
        if u.scheme!='https' or not u.hostname or u.username or u.password or u.query or u.fragment or u.port not in (None,443):raise ValueError('Ugyldig URL')
        status,headers,body,truncated=fetch(url)
        r['checks']['https']='completed';r['coverage']['httpStatus']=status
        if not 200<=status<300:
            add(r,'HTTP_STATUS','medium','[HTTPS]','Siden returnerte HTTP '+str(status)+'. Omdirigeringer følges ikke.','Kontroller URL og serverstatus.');r['checks']['public_page']='incomplete'
        else:r['checks']['public_page']='completed' if not truncated else 'incomplete'
        if 200<=status<300:
            rules={'strict-transport-security':('medium','HSTS'), 'content-security-policy':('medium','CSP'),'x-content-type-options':('medium','MIME-sniffing'),'referrer-policy':('low','Referrer Policy'),'permissions-policy':('low','Permissions Policy')}
            for name,(sev,label) in rules.items():
                if not headers.get(name):add(r,'HEADER_MISSING',sev,'[HTTP header]',label+' mangler.','Vurder en policy tilpasset nettstedet.')
            if headers.get('x-content-type-options','').lower() not in ('','nosniff'):add(r,'HEADER_WEAK','medium','[HTTP header]','X-Content-Type-Options er ikke nosniff.','Bruk nosniff.')
            if not headers.get('x-frame-options') and not re.search(r'(?i)(?:^|;)\s*frame-ancestors\b',headers.get('content-security-policy','')):add(r,'FRAME_POLICY','medium','[HTTP header]','Ingen synlig frame-policy.','Vurder CSP frame-ancestors eller X-Frame-Options.')
            if headers.get('server') or headers.get('x-powered-by'):add(r,'SERVER_METADATA','info','[HTTP header]','Serveridentifikasjon er synlig.','Begrens unødvendig versjonsinformasjon.')
            r['checks']['headers']='completed'
            if 'html' in headers.get('content-type','').lower():
                txt=body.decode('utf-8',errors='replace');p=PageParser();p.feed(txt)
                r['coverage'].update(htmlBytes=len(body),resourceReferences=len(p.refs),scriptReferences=sum(t=='script' for t,_ in p.refs),externalHosts=sorted({urlsplit(urljoin(url,v)).hostname for _,v in p.refs if urlsplit(urljoin(url,v)).hostname not in (None,u.hostname)}))
                scan_text(r,'[offentlig HTML]',txt,[])
            else:add(r,'NOT_HTML','low','[HTTPS]','Responsen er ikke deklarert som HTML.','Bruk en offentlig HTML-side.');r['checks']['public_page']='incomplete'
    except (OSError,ValueError,http.client.HTTPException,UnicodeError):
        add(r,'LIVE_UNAVAILABLE','high','[HTTPS]','HTTPS-kontrollen kunne ikke fullføres.','Kontroller domenet, TLS, nettverk og offentlig tilgjengelighet.');r['checks']['https']='error'
    r['limitations']=['Én GET til oppgitt URL; ingen omdirigeringer, endpoint-søk, innlogging eller belastningstest.','Kun responsheadere og inntil 1 MiB HTML. Ressursinnhold, private stier og API-autentisering er ikke testet.','Manglende header kan kreve manuell vurdering. Ingen bekreftelse av full nettstedssikkerhet.']
    return finish(r)

def html_report(r):
    e=lambda x:html.escape(str(x),quote=True)
    rows=''.join('<tr><td class="'+e(f['severity'])+'">'+e(f['severity'])+'</td><td>'+e(f['code'])+'</td><td>'+e(f['path'])+(':'+e(f['line']) if 'line' in f else '')+'</td><td>'+e(f['message'])+'<br><small>'+e(f['recommendation'])+'</small></td></tr>' for f in r['findings'])
    return '''<!doctype html><html lang="nb"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Website Security – rapport</title><style>body{font:15px system-ui;color:#172b3a;background:#eef2f5;margin:0;padding:32px}main{max-width:1150px;margin:auto;background:white;padding:28px;border-radius:12px}h1{font-size:26px}h2{font-size:18px;margin-top:28px}table{width:100%;border-collapse:collapse}td,th{padding:10px;border-bottom:1px solid #dce3e9;text-align:left;vertical-align:top;overflow-wrap:anywhere}.critical,.high{color:#a22;font-weight:bold}.medium{color:#965b09}small{color:#526575}pre{white-space:pre-wrap;overflow-wrap:anywhere}code{font-size:13px}</style><main>'''+f'<h1>Website Security &amp; Production Protection</h1><p>v{VERSION} · {e(r["createdAt"])} · {e(r["kind"])}</p><h2>{e(r["target"])}</h2><p><b>{e(r["assessment"])}</b> – '+ ' · '.join(e(k)+': '+e(v) for k,v in r['summary'].items())+'</p><h2>Dekning og kontrollstatus</h2><pre>'+e(json.dumps({'checks':r['checks'],'coverage':r['coverage'],**({'publicationGate':r['publicationGate']} if 'publicationGate' in r else {})},ensure_ascii=False,indent=2))+'</pre><h2>Funn</h2><table><thead><tr><th>Grad</th><th>Kontroll</th><th>Fil</th><th>Funn og tiltak</th></tr></thead><tbody>'+ (rows or '<tr><td colspan="4">Ingen funn innenfor kontrollert omfang.</td></tr>')+'</tbody></table><h2>Begrensninger</h2><ul>'+''.join('<li>'+e(x)+'</li>' for x in r['limitations'])+'</ul></main></html>'

def save_report(r, folder):
    folder=Path(folder);folder.mkdir(parents=True,exist_ok=True);stamp=dt.datetime.now().strftime('%Y%m%d-%H%M%S-%f');base=folder/f'audit-{r["kind"]}-{stamp}'
    for ext,data in (('.json',json.dumps(r,ensure_ascii=False,indent=2)),('.html',html_report(r))):
        with open(base.with_suffix(ext),'x',encoding='utf-8') as f:f.write(data+'\n')
    return base.with_suffix('.html')

def default_output():return Path(os.environ.get('LOCALAPPDATA') or Path.home()/'.local'/'share')/'WSPP'/'Reports'

def main():
    p=argparse.ArgumentParser(description='Website Security & Production Protection v'+VERSION);g=p.add_mutually_exclusive_group(required=True);g.add_argument('--local');g.add_argument('--live');g.add_argument('--verify-website');p.add_argument('--private',help='Separat privat pakke sammen med --local');p.add_argument('--output',default=str(default_output()));a=p.parse_args()
    if a.private and not a.local:p.error('--private krever --local')
    if a.local:
        source=Path(a.local).expanduser().resolve();out=Path(a.output).expanduser().resolve()
        if source.is_dir() and (source==out or source in out.parents):p.error('Rapporter må lagres utenfor inndata')
    if a.private:
        from private_guard import audit_pair, publication_gate
        private=Path(a.private).expanduser().resolve()
        if private.is_dir() and (private==out or private in out.parents):p.error('Rapporter må lagres utenfor inndata')
        r=audit_pair(a.local,a.private);r['publicationGate']=publication_gate(r)
    elif a.verify_website:
        from live_verification import verify_website
        try:r=verify_website(a.verify_website)
        except ValueError:p.error('Ugyldig HTTPS-adresse')
    else:r=audit_local(a.local) if a.local else audit_live(a.live)
    dest=save_report(r,a.output);print(json.dumps({'summary':r['summary'],'assessment':r['assessment'],'report':str(dest)},ensure_ascii=False));return 2 if r['summary']['critical'] or r.get('publicationGate',{}).get('decision')=='BLOCK' else 1 if r['assessment']=='REVIEW_REQUIRED' else 0
if __name__=='__main__':sys.exit(main())
