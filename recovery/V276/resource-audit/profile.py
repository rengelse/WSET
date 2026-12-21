#!/usr/bin/env python3
"""Reproducible isolated baseline for MAL transaction writer. No network, no live registry."""
import argparse,csv,hashlib,json,shutil,subprocess,tempfile
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--mal-root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--counts',nargs='+',type=int,default=[16,256,1024,2048]);p.add_argument('--limits',nargs='+',default=['96M','256M']);a=p.parse_args()
assert all(0<n<=10000 for n in a.counts),'Benchmark fixture limit only; not an application limit'
source=a.mal_root/'server/property'; engine=[source/'repository/cbpm-repository.php',source/'sync/cbpm-sync-lib.php',source/'sync/cbpm-xml-folders.php'];script=Path(__file__).with_name('transaction-profile.php');a.output.mkdir(parents=True,exist_ok=True)
meta={'php':subprocess.check_output(['php','-v'],text=True).splitlines()[0],'modules':subprocess.check_output(['php','-m'],text=True).splitlines(),'engine_sha256':{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in engine},'note':'Isolated real transaction writer; synthetic XML and catalogue callback. No DOM parsing, no HTTP, no complete CRON or hosting quota. /usr/bin/time measures PHP process RSS, CPU and wall time.'}
(a.output/'resource-environment.json').write_text(json.dumps(meta,indent=2));rows=[]
with tempfile.TemporaryDirectory(prefix='wp06-profile-') as d:
 root=Path(d)
 for count in a.counts:
  fixture=root/'fixture';fixture.mkdir(exist_ok=True)
  for variant,price in [('prior',250000),('next',249000)]:
   with (fixture/(variant+'.xml')).open('w') as f:
    f.write('<root><kyero><feed_version>3</feed_version></kyero>\n')
    for i in range(count):f.write(f'<property><id>p-{i}</id><ref>R-{i}</ref><price>{price}</price><currency>EUR</currency><price_freq>sale</price_freq><desc><en>'+('x'*32768)+'</en></desc></property>\n')
    f.write('</root>')
  for limit in a.limits:
   for mode in ('identical','metadata-only','changed'):
    with tempfile.TemporaryDirectory(prefix='case-',dir=root) as b:
     base=Path(b);(base/'engine').mkdir();(base/'.wp06-test-only').touch()
     for f in engine:shutil.copyfile(f,base/'engine'/f.name)
     for n in ('approved.xml','source.xml','provider.xml'):shutil.copyfile(fixture/'prior.xml',base/n)
     (base/'state.json').write_text('previous\n');timing=base/'time.txt'
     r=subprocess.run(['/usr/bin/time','-f','%M;%U;%S;%e','-o',str(timing),'php','-d','memory_limit='+limit,str(script),str(fixture),str(base),mode,str(count)],capture_output=True,text=True,timeout=180)
     t=timing.read_text().strip().splitlines()[-1].split(';');result=json.loads(r.stdout) if r.returncode==0 else {}
     row={'records':count,'mode':mode,'php_limit':limit,'input_bytes':(fixture/'prior.xml').stat().st_size,'exit':r.returncode,'rss_kib':t[0],'cpu_user_s':t[1],'cpu_sys_s':t[2],'wall_s':t[3],**{k:result.get(k,'') for k in ['php_peak_bytes','elapsed_internal_ms','catalogue_calls','activated_writes','journal_bytes','integrity']},'error':r.stderr.strip().replace(str(base),'[test-root]').replace('\n',' | ')[:1000]}
     rows.append(row);print(row,flush=True)
 for f in fixture.iterdir():f.unlink()
with (a.output/'RESOURCE-BASELINE-276.csv').open('w',newline='',encoding='utf-8-sig') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]),delimiter=';');w.writeheader();w.writerows(rows)
