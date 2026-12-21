"""Fixed local WSET bridge. No website code execution; no server administration."""
import sys, json, zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from private_guard import audit_pair
from protector import protect
from live_verification import verify_website
from hardening import audit_website

def main():
    if sys.version_info < (3,10): raise RuntimeError('Python 3.10+ required')
    request=json.loads(sys.stdin.read(65536)); op=request['operation']
    if op=='live':
        r=verify_website(request['url'],protected_reads=['/api/analytics/report.php'] if request.get('analytics') else [])
        return {'schema':'wspp-wset-result-v1','operation':op,'report':r}
    if op!='protect': raise ValueError('Unknown operation')
    pub=Path(request['public']); priv=Path(request['private']); dest=Path(request['output'])
    before=audit_pair(pub,priv)
    if before['publicationGate']['decision']=='BLOCK':return {'schema':'wspp-wset-result-v1','operation':op,'status':'BLOCK','report':before}
    with zipfile.ZipFile(pub) as z: preserve=[n for n in z.namelist() if n.startswith('assets/analytics/')]
    r=protect(pub,dest,private_source=priv,preserve=preserve)
    # Platform-neutral review, no Apache rule generation or modifications to private code.
    review=audit_website(dest/'www',priv)
    return {'schema':'wspp-wset-result-v1','operation':op,'status':'BLOCK' if review['summary']['critical'] or review['summary']['high'] or r['auditAfter']['publicationGate']['decision']!='ALLOW_LOCAL_SCOPE' else 'ALLOW_LOCAL_SCOPE','report':r,'websiteReview':review}
if __name__=='__main__':
    try: print(json.dumps(main(),ensure_ascii=True))
    except Exception: print(json.dumps({'schema':'wspp-wset-result-v1','status':'ERROR','message':'Sikkerhetsmotoren kunne ikke fullføre. Kontroller Python/Node.js og pakkens kompatibilitet.'}));sys.exit(1)
