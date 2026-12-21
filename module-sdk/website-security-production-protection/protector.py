"""Copy-only source protection. No execution or deployment of website content."""
from __future__ import annotations
import argparse, collections, hashlib, html, json, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import quote
from private_guard import audit_pair
from audit import audit_local, timestamp, safe_name, MAX_TEXT
from optimizer import (OptimizationError, copy_public, files, file_hash, read_text, Page,
                       MANIFEST, MARKERS, optimize, esbuild_path, js_rename_safe)
VERSION='1.6.0'
STRUCTURE='wset-structured-webroot-v1.json'
BASE=Path(__file__).resolve().parent
CODE={'.js','.mjs','.cjs','.css'}
TEXT={'.html','.htm','.js','.mjs','.cjs','.css','.json','.php','.xml','.svg','.txt','.htaccess','.webmanifest','.ini','.conf','.yaml','.yml'}
HASHED=re.compile(r'^[0-9a-f]{20}\.(?:js|css)$',re.I)
MAP_DIRECTIVE=re.compile(r'^\s*[#@]\s*sourceMappingURL\s*=',re.I)
CSS_URL=re.compile(r'url\s*\(',re.I)

def node_path():return shutil.which('node')
def js_cleanup(text,rename=False):
    node=node_path()
    if not node:raise OptimizationError('Node.js 18+ kreves for kildekodebeskyttelse')
    cmd=[node,str(BASE/'protect-js.cjs')]+(['--rename'] if rename else [])
    p=subprocess.run(cmd,input=text.encode('utf-8'),stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=30)
    if p.returncode:raise OptimizationError('JavaScript-parser/omdøping feilet')
    return json.loads(p.stdout)

def css_cleanup(text):
    # Only actual CSS comments; skip strings, escapes and unquoted URL tokens.
    i=0;patches=[];length=len(text)
    while i<length:
        c=text[i]
        if c=='\\':
            # Escaped identifiers can spell url(); do not guess at comment boundaries.
            return text,0
        if c in "\"'":
            q=c;i+=1
            while i<length and text[i]!=q:
                i+=2 if text[i]=='\\' else 1
            if i>=length:raise OptimizationError('Uavsluttet CSS-streng')
            i+=1;continue
        # Conservatively skip the complete URL function, including quoted URLs.
        m=CSS_URL.match(text,i) if c in 'uU' else None
        if m:
            i=m.end();q=None
            while i<length:
                v=text[i]
                if v=='\\':i+=2;continue
                if q:
                    if v==q:q=None
                elif v in "\"'":q=v
                elif v==')':break
                i+=1
            if i>=length:raise OptimizationError('Uavsluttet CSS-URL')
            i+=1;continue
        if text.startswith('/*',i):
            end=text.find('*/',i+2)
            if end<0:raise OptimizationError('Uavsluttet CSS-kommentar')
            if MAP_DIRECTIVE.match(text[i+2:end]):patches.append((i,end+2))
            i=end+2;continue
        i+=1
    for s,e in reversed(patches):text=text[:s]+' '+''.join(x for x in text[s:e] if x in '\r\n')+text[e:]
    return text,len(patches)

def read_manifest(root):
    p=root/MANIFEST
    if any((root/n).exists() for n in MARKERS-{MANIFEST}):raise OptimizationError('Ukjent publiseringsmanifest')
    if not p.exists():return None
    data=json.loads(read_text(p));actual={q.relative_to(root).as_posix():file_hash(q) for q in files(root) if q!=p}
    if data.get('format')!=2 or data.get('files')!=actual:raise OptimizationError('Inndata avviker fra CBPM-manifest')
    return data

def refresh_manifest(root,manifest):
    if manifest is None:return
    manifest['files']={p.relative_to(root).as_posix():file_hash(p) for p in files(root) if p!=root/MANIFEST}
    (root/MANIFEST).write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def blockers(report):return report['summary']['critical'] or report['summary']['high'] or report['coverage']['errors'] or report['coverage']['skippedTextFiles']
def refs(root,name,exclude=()):
    # Conservative literal check, not proof of dynamic unreachability.
    base=PurePosixPath(name).name
    needles={base.lower().encode(),quote(base,safe='').lower().encode(),name.lower().encode()}
    for p in files(root):
        n=p.relative_to(root).as_posix()
        if n==name or n in exclude or p.suffix.lower() not in TEXT and p.name!='.htaccess':continue
        if p.stat().st_size>MAX_TEXT:return True
        data=p.read_bytes().lower()
        if any(x in data for x in needles):return True
    return False

def protected_integrity(root):
    # Do not rewrite assets in packages with SRI/CSP hashes or precompressed variants.
    for p in files(root):
        if p.suffix.lower() in ('.br','.gz'):return True
        if p.suffix.lower() in TEXT or p.name=='.htaccess':
            d=p.read_bytes()
            if re.search(rb'(?i)\bintegrity\s*=|\bsha(?:256|384|512)-[A-Za-z0-9+/=]{12,}',d):return True
    return False

def protect(source,output,*,rename=(),optimize_copy=True,externalize_metadata=True,prune=(),tool=None,private_source=None,preserve=()):
    source=Path(source).expanduser().absolute();output=Path(output).expanduser().absolute()
    if output.exists() or output.is_symlink():raise OptimizationError('Målmappen finnes allerede')
    if source.is_dir() and (output.resolve().is_relative_to(source.resolve()) or source.resolve().is_relative_to(output.resolve())):raise OptimizationError('Velg mål utenfor inndata')
    if private_source is not None:
        private_path=Path(private_source).expanduser().resolve()
        if private_path.is_dir() and (output.resolve().is_relative_to(private_path) or private_path.is_relative_to(output.resolve())):raise OptimizationError('Velg mål utenfor privat inndata')
    if not output.parent.is_dir():raise OptimizationError('Målets overordnede mappe må finnes')
    if not node_path():raise OptimizationError('Installer Node.js 18+ før kildekodebeskyttelse')
    rename=set(rename);prune=set(prune);preserve=set(preserve)
    if any(not safe_name(n) or PurePosixPath(n).suffix.lower()!='.js' for n in rename):raise OptimizationError('Velg konkrete relative .js-filer for omdøping')
    if any(not safe_name(n) or PurePosixPath(n).suffix.lower() not in ('.js','.css') for n in prune):raise OptimizationError('Velg konkrete relative JS/CSS-filer for fjerning')
    if rename and not esbuild_path():raise OptimizationError('Omdøping krever esbuild. Kjør SETUP-OPTIMIZER.cmd')
    stage=Path(tempfile.mkdtemp(prefix='.wspp-protect-',dir=output.parent));root=stage/'www';root.mkdir();private=stage/'private-metadata';private.mkdir()
    counts=collections.Counter();changed=[];skipped=[];removed=[];limits=[];mapping={};bundles=[]
    def skip(n,why):skipped.append({'path':n,'reason':why})
    def remove(n):
        (root/n).unlink();removed.append(n)
    try:
        before_bytes=copy_public(source,root);before=audit_pair(root,private_source) if private_source is not None else audit_local(root)
        if before.get('publicationGate',{}).get('decision')=='BLOCK':raise OptimizationError('Privat pakkekontroll avviste inndata')
        if blockers(before):raise OptimizationError('Inndata har alvorlige funn eller ufullstendig audit; analyser først')
        manifest=read_manifest(root);originals={p.relative_to(root).as_posix():file_hash(p) for p in files(root)}
        if not rename.issubset(originals):raise OptimizationError('Valgt JavaScript finnes ikke i pakken')
        locked=protected_integrity(root)
        if locked:
            if rename or prune:raise OptimizationError('SRI/CSP-hash eller komprimert sidefil hindrer valgt omskriving')
            limits.append('SRI/CSP-hash eller komprimert sidefil funnet: kode og HTML beholdt uendret; optimalisering hoppet over.')
        for n in sorted(originals):
            p=root/n;ext=p.suffix.lower()
            if locked or n in preserve:continue
            if ext in CODE:
                if HASHED.fullmatch(p.name):
                    skip(n,'Innholdsbasert filnavn: bruk opprinnelig pakke for å beskytte før hashing');continue
                if any(x in ('vendor','third_party','third-party','node_modules') for x in PurePosixPath(n).parts) or '.min.' in p.name:
                    if n in rename:raise OptimizationError('Omdøping av tredjeparts-/minifisert kode ikke tillatt')
                    skip(n,'Tredjeparts-/minifisert ressurs beholdt');continue
                text=read_text(p)
                if ext=='.css':
                    new,maps=css_cleanup(text);c=0;did=False
                else:
                    if n in rename and (not js_rename_safe(text.encode()) or re.search(r'\b(?:with|Function)\b',text)):
                        raise OptimizationError('Valgt JS har modul/dynamisk kode eller selvreferanse: '+n)
                    try:r=js_cleanup(text,n in rename)
                    except OptimizationError:
                        if n in rename:raise
                        skip(n,'Parser kunne ikke behandle filen; original beholdt');continue
                    if n in rename and r['sourceType']!='script':raise OptimizationError('Kun klassisk JS kan omdøpes: '+n)
                    new,maps,c,did=r['code'],r['maps'],r['removed'],r['renamed'];counts['jsWhitespaceCompacted']+=int(r['compacted'])
                if new!=text:
                    p.write_bytes(new.encode('utf-8'));changed.append(n)
                counts['sourceMapDirectivesRemoved']+=maps;counts['developerCommentsRemoved']+=c;counts['identifierPasses']+=int(did)
            elif ext in ('.html','.htm'):
                text=read_text(p);page=Page(text);patches=[]
                for s,e,tag,a,raw,unique in page.tags:
                    if tag=='meta' and unique and (a.get('name') or '').lower()=='generator':patches.append((s,e))
                for s,e in reversed(patches):text=text[:s]+text[e:]
                if patches:p.write_bytes(text.encode('utf-8'));changed.append(n);counts['generatorTagsRemoved']+=len(patches)
        # Remove only valid source maps with no remaining literal references. Preserve ambiguous maps.
        for p in files(root):
            if p.suffix.lower()!='.map':continue
            n=p.relative_to(root).as_posix()
            try:m=json.loads(read_text(p));valid=isinstance(m,dict) and m.get('version')==3 and ('mappings' in m or 'sections' in m)
            except (ValueError,OSError):valid=False
            if not valid or locked or refs(root,n,exclude=MARKERS):skip(n,'Ukjent kartformat, integritetskrav eller fortsatt referert');continue
            remove(n);counts['sourceMapsRemoved']+=1
        refresh_manifest(root,manifest)
        if optimize_copy and not locked:
            dest=stage/'optimization-work';r=optimize(root,dest,tool=tool,keep_aliases=True,preserve=preserve)
            shutil.rmtree(root);(dest/'www').rename(root);mapping=r['assets'];bundles=r['bundles'];limits.extend(r['limitations']);counts['optimizationRuns']=1
            shutil.rmtree(dest)
        # Explicit, static-only pruning. No PHP, modules, dynamic URL references, or unknown target.
        if prune:
            if any(p.suffix.lower() in ('.php','.asp','.aspx','.cgi','.mjs','.cjs','.wasm','.json') and p.name not in MARKERS|{STRUCTURE} for p in files(root)):
                raise OptimizationError('Fjerning av gamle ressurser støttes kun i eksplisitt statisk pakke')
            for n in sorted(prune):
                if n not in originals or not (root/n).is_file() or not optimize_copy:raise OptimizationError('Ugyldig valgt originalressurs: '+n)
                if n not in mapping and not any(n in b['sources'] for b in bundles):raise OptimizationError('Ingen dokumentert erstatning: '+n)
                if mapping.get(n)==n or refs(root,n,exclude=MARKERS):raise OptimizationError('Originalressurs fortsatt referert: '+n)
                # JavaScript can assemble URLs at runtime. Require explicit review; no automatic pruning by default.
                remove(n);counts['aliasesRemoved']+=1
        # Relocate only the known metadata contract and only when not directly referenced.
        if externalize_metadata:
            p=root/STRUCTURE
            if p.is_file():
                try:d=json.loads(read_text(p));known=d.get('format')==1 and d.get('mode')=='structured-test' and set(d)<={'format','mode','publicLanguages','assetDirectories'}
                except (ValueError,AttributeError):known=False
                if known and not refs(root,STRUCTURE,exclude=MARKERS):shutil.copyfile(p,private/STRUCTURE);remove(STRUCTURE);counts['metadataRelocated']+=1
                else:skip(STRUCTURE,'Ukjent eller referert metadata')
            if manifest is not None:
                if refs(root,MANIFEST,exclude=MARKERS):skip(MANIFEST,'Manifest er referert; beholdt')
                else:
                    remove(MANIFEST);counts['metadataRelocated']+=1
                    manifest['files']={p.relative_to(root).as_posix():file_hash(p) for p in files(root)}
                    (private/MANIFEST).write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
                    manifest=None
        refresh_manifest(root,manifest)
        after=audit_pair(root,private_source) if private_source is not None else audit_local(root)
        if after.get('publicationGate',{}).get('decision')=='BLOCK':raise OptimizationError('Privat pakkekontroll avviste resultatet')
        if blockers(after) or after['coverage']['missingReferences']>before['coverage']['missingReferences']:raise OptimizationError('Sluttaudit avviste pakken')
        def missing(r):return collections.Counter((f['code'],f['path']) for f in r['findings'] if f['code']=='MISSING_ASSET')
        if missing(after)-missing(before):raise OptimizationError('Nye manglende ressurser')
        final={p.relative_to(root).as_posix():file_hash(p) for p in files(root)}
        # Include optimizer intermediate removals only if originally present.
        removed=sorted(set(originals)-set(final))
        limits.extend(['Kildekode i nettleseren kan fortsatt leses og rekonstrueres. Ingen kryptering eller sikkerhetsbarriere.','PHP/serverkode, synlig kundeinnhold og private pakker endres ikke.','Dynamiske adresser og ukjente avhengigheter kan ikke bevises trygge med statisk analyse. Gamle kompatibilitetsadresser beholdes som standard.','Privat metadata og sletteliste er kun lokale hjelpemidler. Ikke bruk denne pakken med WSETs automatiske synkronisering før integrasjonen er etablert.','Test alle sider og moduler på staging. Ved tidligere publisering må gamle offentlige kopier fjernes kontrollert; ingen serverendringer utføres.'])
        if not rename:limits.append('Ingen symbolomdøping valgt; parserbasert kommentar- og whitespace-opprydding er ikke obfuscation.')
        report={'schema':'wspp-protection-v1','moduleVersion':VERSION,'createdAt':timestamp(),'source':source.name,'beforeFiles':len(originals),'afterFiles':len(final),'beforeBytes':before_bytes,'afterBytes':sum(p.stat().st_size for p in files(root)),'counts':dict(counts),'changed':sorted(n for n in originals if n in final and originals[n]!=final[n]),'removed':removed,'skipped':skipped,'auditBefore':before,'auditAfter':after,'assets':mapping,'bundles':bundles,'limitations':limits,'status':'REVIEW_REQUIRED' if skipped or any(f['code'] in ('SOURCE_MAP','SOURCE_MAP_REFERENCE','PUBLIC_MANIFEST','SOURCE_FILE') for f in after['findings']) else 'LOCAL_CHECKS_COMPLETED'}
        (private/'removed-public-paths.json').write_text(json.dumps(removed,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        (stage/'protection-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        (stage/'protection-report.html').write_text(report_html(report),encoding='utf-8')
        with zipfile.ZipFile(stage/'01-WWW-PROTECTED.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
            for p in files(root):z.write(p,p.relative_to(root).as_posix())
        with zipfile.ZipFile(stage/'01-WWW-PROTECTED.zip') as z:
            if z.testzip():raise OptimizationError('ZIP-kontroll feilet')
        if output.exists():raise OptimizationError('Mål opprettet under kjøring')
        stage.rename(output);return report
    finally:
        if stage.exists():shutil.rmtree(stage)

def report_html(r):
    esc=lambda s:html.escape(str(s),quote=True)
    rows=''.join(f'<tr><td>{esc(k)}</td><td>{esc(v)}</td></tr>' for k,v in r['counts'].items())
    return '<!doctype html><html lang="nb"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WSPP v1.6.0 – Source Protection</title><style>body{font:15px system-ui;background:#eef2f5;color:#20384a;padding:24px}main{max-width:950px;margin:auto;background:white;padding:28px;border-radius:12px}table{border-collapse:collapse;width:100%}td,th{padding:8px;border-bottom:1px solid #dce3e9;text-align:left}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><main><h1>Source Code Protection · v1.6.0</h1><p>'+esc(r['source'])+' · '+esc(r['createdAt'])+'</p><h2>'+esc(r['status'])+'</h2><table><tr><th>Kontroll</th><th>Før</th><th>Etter</th></tr>'+f'<tr><td>Filer</td><td>{r["beforeFiles"]}</td><td>{r["afterFiles"]}</td></tr><tr><td>Byte</td><td>{r["beforeBytes"]:,}</td><td>{r["afterBytes"]:,}</td></tr></table><h2>Utført</h2><table>'+rows+'</table><h2>Audit før / etter</h2><pre>'+esc(json.dumps({'before':r['auditBefore']['summary'],'after':r['auditAfter']['summary']},indent=2))+'</pre><h2>Endrede, fjernede og utelatte filer</h2><pre>'+esc(json.dumps({k:r[k] for k in ('changed','removed','skipped')},ensure_ascii=False,indent=2))+'</pre><h2>Begrensninger</h2><ul>'+''.join('<li>'+esc(x)+'</li>' for x in r['limitations'])+'</ul></main></html>'

def main():
    p=argparse.ArgumentParser(description='WSPP Source Code Protection');p.add_argument('source');p.add_argument('output');p.add_argument('--rename-js',action='append',default=[]);p.add_argument('--no-optimize',action='store_true');p.add_argument('--keep-metadata',action='store_true');p.add_argument('--prune-static-alias',action='append',default=[]);p.add_argument('--private');a=p.parse_args()
    try:r=protect(a.source,a.output,rename=a.rename_js,optimize_copy=not a.no_optimize,externalize_metadata=not a.keep_metadata,prune=a.prune_static_alias,private_source=a.private);print(json.dumps({k:r[k] for k in ('status','counts','removed','limitations')},ensure_ascii=False));return 0
    except (OSError,ValueError,RuntimeError,subprocess.SubprocessError,zipfile.BadZipFile) as e:print('Beskyttelse avbrutt: '+str(e),file=sys.stderr);return 1
if __name__=='__main__':sys.exit(main())
