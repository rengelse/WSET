"""WSPP 1.4: conservative Apache hardening, API inventory and deployment review.
Never deploys files, executes site code, sends API requests or changes private input.
"""
from __future__ import annotations
import argparse, hashlib, json, re, shutil, tempfile, zipfile
from pathlib import Path, PurePosixPath
from audit import add, finish, html_report, safe_name, safe_label, MAX_TEXT, timestamp
from private_guard import audit_pair, entries, publication_gate
from optimizer import copy_public, files, file_hash, MANIFEST, MARKERS, read_text
from audit import VERSION

from apache_adapter import apache_policy, strip_managed, simple_rules, HardeningError

PHP_EXT={'.php','.php3','.php4','.php5','.php7','.php8','.phtml','.phar','.cgi','.pl','.asp','.aspx','.jsp'}
METHODS={'GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'}
SIGNALS={
 'auth_hint':r'\b(?:authorize|authenticate|hash_equals|HTTP_AUTHORIZATION|REDIRECT_HTTP_AUTHORIZATION|requireAuth|verifyToken)\b',
 'method_hint':r'\b(?:REQUEST_METHOD|method_not_allowed)\b',
 'https_hint':r'\b(?:requireHttps|HTTPS)\b',
 'no_store_hint':r'Cache-Control[^\r\n]{0,80}no-store',
 'rate_limit_hint':r'\b(?:rateLimit|rate_limit|throttle|too_many_requests)\b',
 'private_dependency_hint':r'\b(?:require_once|require|include_once|include)\b',
 'error_detail_hint':r'(?:->getMessage\s*\(|display_errors\s*[,=]|\bvar_dump\s*\()',
 'cors_wildcard_hint':r'Access-Control-Allow-Origin\s*:\s*\*',
 'input_limit_hint':r'\b(?:CONTENT_LENGTH|body_too_large|payload_too_large)\b|file_get_contents\s*\(\s*[\"\']php://input',
 'csrf_hint':r'\b(?:csrf|checkCollect|HTTP_ORIGIN|HTTP_SEC_FETCH_SITE)\b',
}
def normalize_contracts(contracts):
    """Optional exact-path declarations from module owners, not inferred authorization."""
    if contracts is None:return {}
    if not isinstance(contracts,dict) or len(contracts)>2000:raise HardeningError('Ugyldig API-kontrakt')
    out={}
    for path,v in contracts.items():
        if not isinstance(path,str) or not safe_name(path) or not re.fullmatch(r'[A-Za-z0-9_./-]+',path):raise HardeningError('Ugyldig API-kontraktsti')
        if not isinstance(v,dict) or set(v)!={'access','methods'} or v['access'] not in ('public','protected') or not isinstance(v['methods'],list) or not v['methods'] or any(not isinstance(m,str) or m not in METHODS for m in v['methods']) or len(set(v['methods']))!=len(v['methods']):raise HardeningError('Ugyldig tilgangs- eller metodekontrakt')
        out[path]={'access':v['access'],'methods':sorted(v['methods'])}
    return out

def api_inventory(public, contracts=None, *, review_apache=False):
    contracts=normalize_contracts(contracts);found={};configs=[];budget=0;count=0
    with entries(public,True) as items:
        for name,size,opener in items:
            count+=1
            if count>25000 or not safe_name(name):raise HardeningError('Utrygg eller for stor pakke')
            p=PurePosixPath(name);is_config=p.name.lower() in ('.htaccess','web.config','.user.ini','php.ini')
            is_api=p.suffix.lower() in PHP_EXT or name in contracts
            if not (is_config or is_api):continue
            if size>MAX_TEXT or budget+size>64*1024*1024:raise HardeningError('API- og konfigurasjonskontroll overskrider tekstbudsjett')
            with opener() as f:data=f.read(size+1)
            if len(data)!=size:raise HardeningError('Ufullstendig fil i kontroll')
            budget+=size
            try:text=data.decode('utf-8-sig')
            except UnicodeError:raise HardeningError('API- eller konfigurasjonsfil kan ikke leses som UTF-8') from None
            if is_config:
                compatible=False
                if review_apache and p.name=='.htaccess':
                    try:compatible=simple_rules(text,root=name=='.htaccess')
                    except HardeningError:pass
                configs.append({'path':safe_label(name),'compatible':compatible if review_apache else None,'kind':p.name.lower()})
            if is_api:
                found[name]={'path':safe_label(name),'contract':contracts.get(name),'signals':[k for k,v in SIGNALS.items() if re.search(v,text,re.I)],'status':'STATIC_REVIEW_ONLY'}
    return sorted(found.values(),key=lambda x:x['path']),configs,sorted(set(contracts)-set(found))

def _audit_website(public,private,*,contracts=None,hsts=False,csp_report_only=False,apache=False):
    rules=apache_policy(hsts=hsts,csp_report_only=csp_report_only) if apache else None
    r=audit_pair(public,private);r['kind']='server-hardening' if apache else 'website-hardening'
    r['checks'].update(server_configuration_review='not_verified',api_inventory='not_verified',api_runtime='not_verified',effective_headers='not_verified')
    r['serverPolicy']={'profile':'apache-2.4','requiredModules':['mod_rewrite','mod_headers','mod_authz_core'],'hstsOptIn':hsts,'cspReportOnly':csp_report_only,'sha256':hashlib.sha256(rules.encode()).hexdigest(),'applied':False} if apache else {'profile':'platform-independent','applied':False}
    r['apiEndpoints']=[];r['configurationFiles']=[]
    # Retain existing pair gate (kind must remain pair when recalculating).
    pair_gate=r['publicationGate']
    if pair_gate['decision']!='BLOCK':
        try:
            endpoints,configs,missing=api_inventory(public,contracts,review_apache=apache)
            r['apiEndpoints']=endpoints;r['configurationFiles']=configs
            r['coverage']['apiEndpoints']=len(endpoints);r['coverage']['configurationFiles']=len(configs)
            r['checks']['api_inventory']='completed';r['checks']['server_configuration_review']='completed'
            for config in configs:
                if apache and not config['compatible']:
                    add(r,'SERVER_CONFIG_REVIEW','medium',config['path'],'Eksisterende serverregler kan ikke slås sammen automatisk.','Behold reglene; vurder konflikter og test sammenslåing på staging.')
            for e in endpoints:
                if e['contract'] is None:add(r,'API_UNDECLARED','medium',e['path'],'API eller kjørbar serverfil mangler eksplisitt tilgangs-/metodekontrakt.','Avklar offentlig eller beskyttet tilgang, metoder og test autentisering.')
                elif e['contract']['access']=='protected' and 'auth_hint' not in e['signals']:add(r,'API_AUTH_REVIEW','medium',e['path'],'Ingen gjenkjennelig lokal autentiseringsindikator. Kan være delegert.','Kontroller autentiseringsrekkefølge og negative tester i modulen.')
                if 'error_detail_hint' in e['signals']:add(r,'API_ERROR_REVIEW','low',e['path'],'Mulig eksponering av intern diagnostikk.','Kontroller at feilrespons ikke lekker private stier, nøkler eller stacktraces.')
                if 'cors_wildcard_hint' in e['signals']:add(r,'API_CORS_REVIEW','medium',e['path'],'Mulig wildcard CORS-regel.','Kontroller at CORS er tilsiktet og ikke brukes som autentisering.')
            for _ in missing:add(r,'API_CONTRACT_MISSING','medium','[API-kontrakt]','Deklarert endepunkt finnes ikke i pakken.','Kontroller modulkontrakt og dynamiske ruter.')
        except (OSError,ValueError,RuntimeError,zipfile.BadZipFile):
            r['checks']['api_inventory']='incomplete';r['checks']['server_configuration_review']='incomplete'
            add(r,'SERVER_REVIEW_INCOMPLETE','high','[server]','Serverkonfigurasjon/API-inventar kunne ikke kontrolleres.','Kontroller lesbarhet, størrelse og pakkestruktur.')
    reasons=list(pair_gate['reasons'])
    if r['checks']['api_inventory']!='completed':reasons.append('server_inventory_incomplete')
    if apache and any(not c['compatible'] for c in r['configurationFiles']):reasons.append('existing_configuration_requires_review')
    r['hardeningGate']={'decision':'BLOCK' if reasons else 'ALLOW_STAGING_COPY','reasons':reasons,'liveServerVerified':False,'apiAuthenticationVerified':False}
    r['limitations'] += ['Kun Apache 2.4-kandidat; krever mod_rewrite, mod_headers, mod_authz_core og nødvendige AllowOverride-rettigheter. Ingen endringer på serveren.','HSTS er eksplisitt opt-in (ett døgn, ingen includeSubDomains/preload); aktiver kun på verifisert HTTPS-host. CSP er valgfri report-only, ikke håndheving. Ingen automatisk HTTPS-redirect bak ukjent proxy.','API-indikatorer er tekstheuristikk, kan treffe kommentarer og delegert kode; autentisering, rate limiting, CSRF, CORS, inputvalidering og effektiv PHP-handler må kontrolleres i modulene og på serveren. Ingen kode er kjørt eller nettverksforespørsel sendt.','SAMEORIGIN kan påvirke innbygging av nettsiden; test på staging. Eksisterende ukjente konfigurasjoner endres ikke.']
    if not apache:
        r['checks']['server_configuration_review']='not_verified'
        r['limitations']=[x for x in r['limitations'] if not x.startswith(('Kun Apache','HSTS er eksplisitt','SAMEORIGIN'))]
        r['limitations'].append('Plattformuavhengig nettsidekontroll; konfigurasjonsfiler registreres, men ingen webserverpolicy genereres eller evalueres.')
    return finish(r)

def audit_website(public,private,*,contracts=None):
    return _audit_website(public,private,contracts=contracts)

def audit_server(public,private,*,contracts=None,hsts=False,csp_report_only=False):
    return _audit_website(public,private,contracts=contracts,hsts=hsts,csp_report_only=csp_report_only,apache=True)

def evaluate_protected_read(contract,observations):
    """Evaluate caller-supplied status observations, no network or secrets.
    Only a declared read endpoint; never invoke write APIs for an auth test.
    Does not validate data isolation, token scope or response body.
    """
    c=normalize_contracts({'endpoint':contract})['endpoint']
    if c['access']!='protected' or 'GET' not in c['methods']:raise HardeningError('Kun deklarert beskyttet GET-endepunkt')
    expected={'anonymous','invalid','authorized'}
    if not isinstance(observations,dict) or set(observations)!=expected or any(type(v) is not int or not 100<=v<=599 for v in observations.values()):raise HardeningError('Ugyldige HTTP-observasjoner')
    if observations['anonymous'] in range(200,300) or observations['invalid'] in range(200,300):status='POTENTIAL_UNAUTHORIZED_SUCCESS'
    elif observations['anonymous'] in (401,403) and observations['invalid'] in (401,403) and 200<=observations['authorized']<300:status='STATUS_PATTERN_MATCH'
    else:status='INCONCLUSIVE'
    return {'status':status,'observations':dict(observations),'authenticationVerified':False,'limitation':'Kun innsendte HTTP-statuser; responsinnhold og autorisering er ikke verifisert.'}

def harden(public,private,output,*,contracts=None,hsts=False,csp_report_only=False):
    """Create a separate staging copy with safe baseline; never overwrite unknown rules."""
    public=Path(public).expanduser().absolute();private=Path(private).expanduser().absolute();output=Path(output).expanduser().absolute()
    if output.exists() or output.is_symlink() or not output.parent.is_dir():raise HardeningError('Velg ny målmappe med eksisterende forelder')
    for p in (public,private):
        if p.is_dir() and (output.resolve().is_relative_to(p.resolve()) or p.resolve().is_relative_to(output.resolve())):raise HardeningError('Mål må ligge utenfor inndata')
    before=audit_server(public,private,contracts=contracts,hsts=hsts,csp_report_only=csp_report_only)
    if before['hardeningGate']['decision']=='BLOCK':raise HardeningError('Pakken krever gjennomgang; kjør serveraudit først')
    staging=Path(tempfile.mkdtemp(prefix='.wspp-hardening-',dir=output.parent));root=staging/'www';root.mkdir()
    try:
        copy_public(public,root)
        copied=audit_server(root,private,contracts=contracts,hsts=hsts,csp_report_only=csp_report_only)
        if copied['hardeningGate']['decision']=='BLOCK':raise HardeningError('Arbeidskopi avvist')
        manifest=None;originals={p.relative_to(root).as_posix():p for p in files(root)}
        if any(n in originals for n in MARKERS-{MANIFEST}):raise HardeningError('Ukjent publiseringsmanifest')
        if MANIFEST in originals:
            manifest=json.loads(read_text(root/MANIFEST))
            if manifest.get('format')!=2 or not isinstance(manifest.get('files'),dict) or set(manifest['files'])!=set(originals)-{MANIFEST} or any(file_hash(originals[n])!=h for n,h in manifest['files'].items()):raise HardeningError('Ugyldig publiseringsmanifest')
        p=root/'.htaccess';old=read_text(p) if p.exists() else ''
        if not simple_rules(old,root=True):raise HardeningError('Eksisterende rotregler krever manuell gjennomgang')
        prefix=strip_managed(old);policy=apache_policy(hsts=hsts,csp_report_only=csp_report_only)
        p.write_bytes((prefix+('' if not prefix or prefix.endswith('\n') else '\n')+policy).encode('utf-8'))
        if manifest is not None:
            manifest['files']={q.relative_to(root).as_posix():file_hash(q) for q in files(root) if q!=root/MANIFEST}
            (root/MANIFEST).write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        after=audit_server(root,private,contracts=contracts,hsts=hsts,csp_report_only=csp_report_only)
        if after['hardeningGate']['decision']=='BLOCK':raise HardeningError('Sluttkontroll avviste arbeidskopien')
        after['serverPolicy']['applied']=True
        after['limitations'].append('Kun .htaccess og eventuelt kjent publiseringsmanifest endret i kopien. Ingen PHP-kode, private filer eller opprinnelige pakker endret. Serverreglene må verifiseres i faktisk hostingmiljø.')
        save_server_report(after,staging)
        with zipfile.ZipFile(staging/'01-WWW-HARDENED.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
            for q in files(root):z.write(q,q.relative_to(root).as_posix())
        with zipfile.ZipFile(staging/'01-WWW-HARDENED.zip') as z:
            if z.testzip():raise HardeningError('ZIP-kontroll feilet')
        if output.exists():raise HardeningError('Mål finnes allerede')
        staging.rename(output);return after
    finally:
        if staging.exists():shutil.rmtree(staging)

def save_server_report(r,folder):
    folder=Path(folder);folder.mkdir(parents=True,exist_ok=True)
    (folder/'server-hardening-report.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    # Escape all inventory and policy data; never include source snippets or token values.
    import html
    extra='<h2>Serverpolicy og API-inventar</h2><pre>'+html.escape(json.dumps({k:r[k] for k in ('serverPolicy','hardeningGate','configurationFiles','apiEndpoints')},ensure_ascii=False,indent=2))+'</pre>'
    (folder/'server-hardening-report.html').write_text(html_report(r).replace('</main>',extra+'</main>'),encoding='utf-8')

def main():
    p=argparse.ArgumentParser(description='WSPP '+VERSION+' – Website Hardening & API Security');p.add_argument('public');p.add_argument('private');p.add_argument('output');p.add_argument('--apply-to-copy',action='store_true',help='Eksplisitt Apache-adapter: endrer kun kopi');p.add_argument('--apache',action='store_true',help='Valgfri Apache 2.4-policygjennomgang');p.add_argument('--contracts');p.add_argument('--hsts',action='store_true',help='Kun etter kontroll av HTTPS-host');p.add_argument('--csp-report-only',action='store_true');a=p.parse_args()
    try:
        contracts=json.loads(Path(a.contracts).read_text(encoding='utf-8')) if a.contracts else None
        if a.apply_to_copy:r=harden(a.public,a.private,a.output,contracts=contracts,hsts=a.hsts,csp_report_only=a.csp_report_only)
        else:
            out=Path(a.output).expanduser().resolve()
            if out.exists() or any(Path(s).is_dir() and out.is_relative_to(Path(s).resolve()) for s in (a.public,a.private)):raise HardeningError('Rapportmål må være nytt og utenfor inndata')
            r=audit_server(a.public,a.private,contracts=contracts,hsts=a.hsts,csp_report_only=a.csp_report_only) if a.apache else audit_website(a.public,a.private,contracts=contracts);save_server_report(r,out)
        print(r['hardeningGate']['decision']);return 2 if r['hardeningGate']['decision']=='BLOCK' else 0
    except (OSError,ValueError,RuntimeError,zipfile.BadZipFile):
        print('Serverkontroll avbrutt. Kontroller inndata, eksisterende regler og målmappe.');return 2

if __name__=='__main__':raise SystemExit(main())
