"""Bounded, read-only website verification. No webserver administration.
The caller supplies authorized website URLs and optionally exact read-only API
contracts / harmless static canary paths. Never execute downloaded code.
"""
from __future__ import annotations
import argparse, http.client, json, re
from pathlib import PurePosixPath, Path
from urllib.parse import urlsplit, urljoin, unquote
from audit import (VERSION, PageParser, add, audit_live, finish, get_https,
                   safe_label, safe_name, scan_text, scan_path, save_report, default_output)

MAX_REQUESTS=24
MAX_ASSETS=15
MAX_API=3
MAX_CANARIES=3
MAX_BODY=1024*1024
NETWORK_ERRORS=(OSError,ValueError,http.client.HTTPException,UnicodeError)

def normalized_url(url, *, origin=None):
    if not isinstance(url,str) or len(url)>2048 or any(ord(c)<33 or ord(c)==127 for c in url):raise ValueError('Ugyldig URL')
    u=urlsplit(url)
    if u.scheme!='https' or not u.hostname or u.username or u.password or u.port not in (None,443) or u.query or u.fragment:raise ValueError('Kun offentlig HTTPS uten query/fragment')
    if origin is not None and u.hostname!=origin:raise ValueError('Kun samme nettsted')
    path=u.path or '/'
    # Do not interpret encoded separators or ambiguous paths; this is not a path probing tool.
    if '\\' in path or '%' in path or '//' in path or any(p in ('.','..') for p in path.split('/')):raise ValueError('Ugyldig sti')
    return f'https://{u.hostname}{path}',u.hostname,path

def explicit_paths(paths, limit):
    if not isinstance(paths,(list,tuple)) or len(paths)>limit or len(set(paths))!=len(paths):raise ValueError('Ugyldig kontrolliste')
    for p in paths:
        if not isinstance(p,str) or not p.startswith('/') or not safe_name(p[1:]) or not re.fullmatch(r'/[A-Za-z0-9_./-]+',p) or p.endswith('/'):raise ValueError('Ugyldig eksakt kontrollsti')
    return list(paths)

def verify_website(url, *, protected_reads=(), private_canaries=(), fetch=get_https):
    """Verify linked JS/CSS and explicitly declared read-only GET APIs.
    private_canaries: exact paths to *harmless static marker files*, HEAD only.
    No credentials from caller; only randomly generated invalid bearer in negative test.
    fetch is injectable for offline regression tests, same response contract as get_https.
    """
    url,host,_=normalized_url(url)
    apis=explicit_paths(protected_reads,MAX_API);canaries=explicit_paths(private_canaries,MAX_CANARIES)
    if set(apis)&set(canaries):raise ValueError('API og statiske markørfiler må være adskilt')
    # No automatically generated requests to hidden files or arbitrary routes.
    n=0;cached=None
    def request(target, *, method='GET', invalid_bearer=False, status_only=False):
        nonlocal n
        target,_,_=normalized_url(target,origin=host)
        if n>=MAX_REQUESTS:raise ValueError('Kontrollbudsjett nådd')
        n+=1
        status,headers,body,truncated=fetch(target,method=method,invalid_bearer=invalid_bearer,status_only=status_only)
        if type(status) is not int or not 100<=status<=599 or not isinstance(body,bytes):raise ValueError('Ugyldig respons')
        return status,{k.lower():v for k,v in headers.items()},body[:MAX_BODY],bool(truncated or len(body)>MAX_BODY)
    def first(target):
        nonlocal cached
        cached=request(target);return cached
    r=audit_live(url,first);r['kind']='website-verification'
    r['checks'].update(linked_code='not_verified',protected_read_rejection='not_verified',private_canaries='not_verified')
    c=r['coverage'];c.update(platform='independent',requestLimit=MAX_REQUESTS,assets=[],protectedReads=[],privateCanaries=[])
    r['limitations']=['Nettstedskontroll fra utsiden. Ingen serveradministrasjon, portskanning, innlogging, oppdagelse av skjulte stier, eksterne domener eller omdirigeringer.','Kun angitt HTML-side og direkte lenkede JS/CSS-ressurser på samme HTTPS-vertsnavn. Ingen kjøring av JavaScript, dynamisk navigasjon eller full gjennomgang av undersider. Query, fragmenter, kodede stier og ukjente ressurstyper hoppes over.','Beskyttede lese-API-er kontrolleres kun med responsstatus, uten å lese responsinnhold. De må deklareres eksplisitt som trygge GET-endepunkter. 401/403 viser avvisning i de to negative testene, ikke full autentisering/autorisasjon. Ingen gyldig nøkkel brukes.','Private markørfiler må være ufarlige, eksplisitt valgte statiske testfiler; kun HEAD. Ingen faktisk database, konfigurasjon eller hemmelighet hentes. 403/404 gjelder kun kontrollert sti og metode; 200 kan være soft-404.','Inntil 24 forespørsler og 1 MiB per respons, ingen automatiske gjentakelser. Hemmelighetsskanning er heuristisk. Ingen responsinnhold eller autentiseringsverdier lagres.']
    # Never continue if the landing page cannot be confirmed, even if probes were requested.
    if not cached or r['checks']['public_page']!='completed':
        c['requests']=n;return finish(r)
    _,headers,body,_=cached
    parser=PageParser();parser.feed(body.decode('utf-8',errors='replace'))
    # Base elements can alter URL resolution; conservatively skip resource checks rather than follow wrong paths.
    from html.parser import HTMLParser
    class BaseParser(HTMLParser):
        has_base=False
        def handle_starttag(self,tag,attrs):
            if tag=='base':self.has_base=True
    bp=BaseParser();bp.feed(body.decode('utf-8',errors='replace'))
    candidates={};skipped=0;failures=0
    for tag,raw in parser.refs:
        if tag not in ('script','link'):continue
        try:
            target,_,path=normalized_url(urljoin(url,raw),origin=host)
            ext=PurePosixPath(path).suffix.lower()
            if ext not in ('.js','.mjs','.css'):continue
            if bp.has_base:raise ValueError('base')
            candidates[target]=(path,ext)
        except ValueError:skipped+=1
    # Leave capacity for explicitly requested checks.
    asset_limit=min(MAX_ASSETS,MAX_REQUESTS-n-2*len(apis)-len(canaries))
    for target,(path,ext) in list(candidates.items())[:asset_limit]:
        item={'path':safe_label(path),'status':'not_verified'};c['assets'].append(item)
        try:
            status,h,b,truncated=request(target);item['httpStatus']=status
            mime=h.get('content-type','').lower().split(';')[0].strip()
            allowed={'text/css'} if ext=='.css' else {'text/javascript','application/javascript','application/ecmascript','text/ecmascript','application/x-javascript'}
            if status!=200 or mime not in allowed or truncated or h.get('content-encoding','identity').lower() not in ('','identity'):
                item['status']='incomplete';failures+=1
                add(r,'LIVE_RESOURCE_UNVERIFIED','medium',path,'Ressursen kunne ikke verifiseres som komplett forventet kodefil.','Kontroller HTTP-status, MIME-type og leveranse.');continue
            try:txt=b.decode('utf-8-sig')
            except UnicodeError:
                item['status']='incomplete';failures+=1;continue
            scan_path(r,path.lstrip('/'));scan_text(r,path,txt,[])
            item['status']='scanned';item['bytes']=len(b)
        except NETWORK_ERRORS:
            item['status']='incomplete';failures+=1
            add(r,'LIVE_RESOURCE_UNAVAILABLE','medium',path,'Kunne ikke lese offentlig ressurs.','Kontroller tilgjengelighet og TLS.')
    skipped+=max(0,len(candidates)-asset_limit);c['skippedLinkedResources']=skipped
    r['checks']['linked_code']='incomplete' if skipped or failures else 'completed' if candidates else 'not_verified'
    if skipped:add(r,'LIVE_RESOURCE_COVERAGE','info','[ressurser]','Enkelte ressurser ble utelatt på grunn av avgrensning eller budsjett.','Vurder separat autorisert kontroll.')
    for path in apis:
        item={'path':safe_label(path),'status':'inconclusive','observations':{}};c['protectedReads'].append(item)
        for label,invalid in [('anonymous',False),('invalidBearer',True)]:
            try:
                status,h,_,_=request('https://'+host+path,invalid_bearer=invalid,status_only=True);item['observations'][label]=status
                if status in range(200,300):
                    add(r,'PROTECTED_READ_POTENTIAL_EXPOSURE','high',path,'Beskyttet lese-API svarte 2xx uten gyldig autentisering. Responsinnhold er ikke lest eller vurdert.','Kontroller tilgangskontroll og eventuell offentlig feilkropp.');item['status']='potential_exposure'
            except NETWORK_ERRORS:item['observations'][label]=None
        if item['status']!='potential_exposure' and all(item['observations'].get(x) in (401,403) for x in ('anonymous','invalidBearer')):item['status']='negative_checks_rejected'
        if item['status']=='inconclusive':add(r,'PROTECTED_READ_INCONCLUSIVE','medium',path,'Negativ autentiseringskontroll kunne ikke avgjøres.','Kontroller installasjon, API-status og autentisering.')
    if apis:r['checks']['protected_read_rejection']='completed' if all(x['status']=='negative_checks_rejected' for x in c['protectedReads']) else 'incomplete'
    for path in canaries:
        item={'path':safe_label(path),'status':'inconclusive'};c['privateCanaries'].append(item)
        try:
            status,_,_,_=request('https://'+host+path,method='HEAD');item['httpStatus']=status
            if status in (403,404):item['status']='denied_or_not_found'
            elif 200<=status<300:
                item['status']='potential_exposure';add(r,'PRIVATE_CANARY_POTENTIAL_EXPOSURE','high',path,'Privat testmarkør svarte 2xx på HEAD.','Kontroller webrot og effektiv filbeskyttelse; 2xx kan være en fallback-side.')
        except NETWORK_ERRORS:pass
        if item['status']=='inconclusive':add(r,'PRIVATE_CANARY_INCONCLUSIVE','medium',path,'Kunne ikke avgjøre tilgang til testmarkør.','Kontroller valgt teststi og HEAD-støtte.')
    if canaries:r['checks']['private_canaries']='completed' if all(x['status']=='denied_or_not_found' for x in c['privateCanaries']) else 'incomplete'
    # Keep legacy verification flags honest: negative status and HEAD checks aren't full verification.
    c['requests']=n
    return finish(r)

def main():
    p=argparse.ArgumentParser(description='WSPP '+VERSION+' – Live Website Security Verification')
    p.add_argument('url');p.add_argument('--protected-read',action='append',default=[],help='Eksakt, autorisert GET-lese-API (ingen sideeffekter)');p.add_argument('--private-canary',action='append',default=[],help='Eksakt sti til ufarlig statisk testmarkør, HEAD');p.add_argument('--output',default=str(default_output()));a=p.parse_args()
    try:r=verify_website(a.url,protected_reads=a.protected_read,private_canaries=a.private_canary);dest=save_report(r,a.output)
    except (OSError,ValueError):print('Kontroll avbrutt: ugyldige inndata eller rapportmål.');return 2
    print(json.dumps({'assessment':r['assessment'],'summary':r['summary'],'report':str(dest)},ensure_ascii=False));return 2 if r['summary']['critical'] else 1 if r['assessment']=='REVIEW_REQUIRED' else 0
if __name__=='__main__':raise SystemExit(main())
