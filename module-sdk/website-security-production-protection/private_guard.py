"""Read-only paired publication audit. No extraction, deployment or credential persistence."""
from __future__ import annotations
import hashlib, os, stat, zipfile, re
from contextlib import contextmanager
from pathlib import Path, PurePosixPath
from audit import (audit_local, add, finish, safe_name, MAX_FILES, MAX_TEXT, MAX_TOTAL, TEXT_EXT)
from secret_rules import assigned_values, secret_matches

MAX_PAIR_BYTES = 2 * 1024**3
MAX_VALUES = 256
WEBROOTS = {'www','public','public_html'}

class GuardError(ValueError): pass

def linked(p):
    s=p.lstat()
    return stat.S_ISLNK(s.st_mode) or bool(getattr(s,'st_file_attributes',0)&0x400)

@contextmanager
def entries(source, public):
    p=Path(source).expanduser().absolute()
    if linked(p): raise GuardError('Lenke i inndata')
    if p.is_dir():
        roots=[p/n for n in WEBROOTS if (p/n).is_dir()]
        if public and len(roots)>1: raise GuardError('Flere webrotmapper')
        if not public and (roots or any((p/n).exists() for n in ('index.html','index.php'))):raise GuardError('Privat inndata inneholder offentlig webrot')
        root=roots[0] if public and roots else p
        if linked(root):raise GuardError('Lenke i webrot')
        def iterator():
            for base,dirs,files in os.walk(root,followlinks=False,onerror=lambda e:(_ for _ in ()).throw(e)):
                for n in dirs+files:
                    f=Path(base)/n
                    if linked(f):raise GuardError('Lenke i inndata')
                    if n in files:
                        s=f.lstat()
                        if not stat.S_ISREG(s.st_mode):raise GuardError('Ikke vanlig fil')
                        yield f.relative_to(root).as_posix(),s.st_size,lambda f=f:f.open('rb')
        yield iterator()
    elif p.is_file() and p.suffix.lower()=='.zip':
        if (public and p.name.upper().startswith('02-UTENFOR')) or (not public and p.name.upper().startswith('01-WWW')):raise GuardError('Feil pakketype')
        with zipfile.ZipFile(p) as z:
            if len(z.infolist())>MAX_FILES:raise GuardError('Filgrense')
            def iterator():
                seen=set()
                for i in z.infolist():
                    n=i.filename.rstrip('/')
                    if not safe_name(n) or n.casefold() in seen or stat.S_ISLNK(i.external_attr>>16):raise GuardError('Utrygg ZIP-oppføring')
                    seen.add(n.casefold())
                    if i.is_dir():continue
                    yield n,i.file_size,lambda i=i:z.open(i)
            yield iterator()
    else:raise GuardError('Velg mappe eller ZIP')

def text_data(data):
    try:
        if data.startswith((b'\xff\xfe',b'\xfe\xff')):return data.decode('utf-16')
        if b'\x00' not in data:return data.decode('utf-8-sig')
    except UnicodeError:pass
    return None

def inventory(source,public,visit):
    total=0; count=0; seen=set(); text_total=0; skipped=0; binary=0
    with entries(source,public) as items:
        for n,size,opener in items:
            count+=1;total+=size
            if count>MAX_FILES or total>MAX_PAIR_BYTES or size<0:raise GuardError('Pakkegrense')
            if not safe_name(n) or n.casefold() in seen:raise GuardError('Utrygg eller duplisert filsti')
            if not public and (n.split('/')[0].lower() in WEBROOTS or n.lower() in ('index.html','index.php')):raise GuardError('Offentlig fil i privat pakke')
            seen.add(n.casefold()); h=hashlib.sha256(); left=size
            buffer=None; candidate=False
            with opener() as f:
                prefix=f.read(min(left,4096));left-=len(prefix);h.update(prefix)
                if not prefix and size:raise GuardError('Ufullstendig fil')
                candidate=(PurePosixPath(n).suffix.lower() in TEXT_EXT or PurePosixPath(n).name.lower() in ('.env','.htaccess','.npmrc','.netrc') or prefix.startswith((b'\xff\xfe',b'\xfe\xff')) or (bool(prefix) and b'\x00' not in prefix and not any(c<32 and c not in (9,10,12,13) for c in prefix)))
                if candidate:
                    if size<=MAX_TEXT and text_total+size<=MAX_TOTAL:buffer=bytearray(prefix)
                    else:skipped+=1
                else:binary+=1
                while left:
                    chunk=f.read(min(left,1024*1024))
                    if not chunk:raise GuardError('Ufullstendig fil')
                    h.update(chunk);left-=len(chunk)
                    if buffer is not None:buffer.extend(chunk)
                if f.read(1):raise GuardError('Filstørrelse endret')
            text=None
            if buffer is not None:
                text_total+=len(buffer);text=text_data(buffer)
                if text is None:skipped+=1
            visit(n,size,h.digest(),text)
    return {'files':count,'bytesHashed':total,'contentBytesInspected':text_total,'filesOutsideContentBudget':skipped,'binaryFilesNotTextScanned':binary}

def audit_pair(public,private):
    """Return normal audit report plus pair checks. Private paths, hashes and values never returned."""
    r=audit_local(public);r['kind']='pair';r['checks'].update(private_inventory='not_verified',private_copy_check='not_verified',private_secret_reuse='not_verified')
    r['limitations'] += ['Pakkepar er lokal kontroll, ikke bevis for faktisk serverplassering.','Eksakte filkopier (minst 32 byte) og gjenkjennelige hemmeligheter i lesbar tekst kontrolleres; modifiserte, kodede eller ukjente verdier kan overses. Binære filer hashes, men tekstskannes ikke.','Privat innhold, private filhasher og verdier lagres ikke i rapporten.']
    hashes=set();values=set();private_paths=set();overflow=False
    def collect(n,size,digest,text):
        nonlocal overflow
        private_paths.add(n.casefold())
        if size>=32:hashes.add(digest)
        if text is None:return
        for _,value in assigned_values(text):
            if len(value)<12 or re.fullmatch(r'[a-fA-F0-9]{64}',value):continue
            if len(values)>=MAX_VALUES and value not in values:overflow=True;continue
            values.add(value)
        for code,_,value,_ in secret_matches(text):
            if code in ('PRIVATE_KEY','CREDENTIAL_URL','LITERAL_CREDENTIAL') or len(value)<24:continue
            if code=='BEARER_LITERAL':value=value.split(None,1)[1]
            if len(values)>=MAX_VALUES and value not in values:overflow=True;continue
            values.add(value)
    try:
        a=Path(public).resolve();b=Path(private).resolve()
        if a==b or a in b.parents or b in a.parents:raise GuardError('Offentlig og privat inndata overlapper')
        private_cov=inventory(private,False,collect)
        r['checks']['private_inventory']='completed'
        r['coverage']['privatePackage']=private_cov
        r['coverage']['privateCredentialCandidates']=len(values)
        def compare(n,size,digest,text):
            if digest in hashes:add(r,'PRIVATE_FILE_COPY','critical',n,'Offentlig fil er byte-identisk med en fil i privat pakke.','Avklar kopien; fjern privat materiale fra offentlig produksjonspakke.')
            elif n.casefold() in private_paths:add(r,'PRIVATE_PATH_COLLISION','high',n,'Samme relative filsti finnes i privat pakke.','Kontroller at offentlig versjon er tilsiktet.')
            if text is not None and any(v in text for v in values):add(r,'PRIVATE_SECRET_REUSE','critical',n,'En identifisert privat hemmelighetsverdi finnes også i offentlig fil (verdi skjult).','Fjern den offentlige verdien og roter berørte hemmeligheter.')
        public_cov=inventory(public,True,compare)
        r['coverage']['publicPairScan']=public_cov
        r['checks']['private_copy_check']='completed'
        incomplete=overflow or private_cov['filesOutsideContentBudget'] or public_cov['filesOutsideContentBudget']
        r['checks']['private_secret_reuse']='incomplete' if incomplete else 'completed'
        if incomplete:add(r,'PAIR_CONTENT_LIMIT','high','[pakkepar]','Innholdskontrollen har nådd en grense.','Gjennomfør kontroll av utelatte filer før publisering.')
    except (OSError,ValueError,RuntimeError,zipfile.BadZipFile,NotImplementedError):
        add(r,'PAIR_INCOMPLETE','high','[pakkepar]','Pakkepar kunne ikke kontrolleres fullstendig.','Velg separate, lesbare og gyldige offentlige/private pakker uten lenker eller sti-konflikter.')
        for k in ('private_inventory','private_copy_check','private_secret_reuse'):
            if r['checks'][k]!='completed':r['checks'][k]='incomplete'
    finally:
        for v in sorted(values,key=len,reverse=True):
            r['target']=r['target'].replace(v,'[skjult]')
            for finding in r['findings']:finding['path']=finding['path'].replace(v,'[skjult]')
        # No returned secret values or private hashes.
        values.clear();hashes.clear();private_paths.clear()
    finish(r)
    r['publicationGate']=publication_gate(r)
    return r

def publication_gate(r):
    """Machine-readable gate for later WSET integration; not a deployed WSET hook."""
    reasons=[]
    if r['summary']['critical'] or r['summary']['high']:reasons.append('serious_findings')
    if r.get('coverage',{}).get('missingReferences'):reasons.append('missing_resources')
    if any(v in ('incomplete','error') for v in r['checks'].values()):reasons.append('incomplete_scan')
    if r.get('kind')!='pair':reasons.append('private_package_not_checked')
    elif any(r['checks'].get(k)!='completed' for k in ('private_inventory','private_copy_check','private_secret_reuse')):reasons.append('private_package_not_verified')
    return {'schema':'wspp-publication-gate-v1','decision':'BLOCK' if reasons else 'ALLOW_LOCAL_SCOPE','reasons':reasons,'liveServerVerified':False}
