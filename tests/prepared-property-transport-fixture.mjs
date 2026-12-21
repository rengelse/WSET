// Test-only boundary for the authenticated PHP command. Actual PHP journal is tested
// separately in MAL-12. This fixture validates staging and CAS and never ships in runtime.
import {readFile,writeFile,mkdir,readdir,rename,unlink,lstat,rmdir} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const hash=b=>createHash('sha256').update(b).digest('hex');
const read=async p=>{try{return await readFile(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const digest=async p=>{const b=await read(p);return b?hash(b):null;};
const sort=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b)));
export async function mockPropertyCommit(handler,request){
 const {id,web}=JSON.parse(request),account=dirname(dirname(dirname(handler))),base=join(account,'storage/property'),stage=join(base,'staging','wset-'+id),p=JSON.parse(await readFile(join(stage,'request.json')));assert.equal(p.id,id);assert.equal(p.web,web);
 const dest=logical=>logical==='operators.json'?join(base,logical):logical==='property-developments.json'?join(account,'app/properties',logical):join(account,p.targets[logical.split('/')[0]],logical.split('/').slice(1).join('/'));
 const inventory=async()=>{const out={'operators.json':await digest(dest('operators.json')),'property-developments.json':await digest(dest('property-developments.json'))};for(const cat of ['New','Existing']){const dir=join(account,p.targets[cat]);out[cat+'/wset-listing-status.json']=await digest(join(dir,'wset-listing-status.json'));for(const n of await readdir(dir))if(/\.xml$/i.test(n))out[cat+'/'+n]=await digest(join(dir,n));}return out;};
 const lock=join(account,'.wset-transfer-publication-lock');let locked=false;const applied=[];
 try{await mkdir(lock);locked=true;assert.deepEqual(sort(await inventory()),sort(p.inventory),'Registerintegritet: endret inventar');const next={...p.inventory};const items=[];
  for(const [i,w] of p.writes.entries()){const target=dest(w.path),prior=await read(target),bytes=await readFile(join(stage,i+'.data'));assert.equal(prior?hash(prior):null,w.before);assert.equal(bytes.length,w.size);assert.equal(hash(bytes),w.sha256);items.push({target,prior,bytes});if(!w.path.startsWith('Images/'))next[w.path]=w.sha256;}
  for(const item of items){await mkdir(dirname(item.target),{recursive:true});const staged=item.target+'.'+id+'.new';await writeFile(staged,item.bytes);applied.push(item);await (this.rename||rename)(staged,item.target);}
  assert.deepEqual(sort(await inventory()),sort(next),'Registerintegritet: sluttinventar avviker');return Buffer.from(JSON.stringify({ok:true,id,committed:true}));
 }catch(e){for(const x of applied.reverse()){if(x.prior===null)await unlink(x.target).catch(()=>{});else await writeFile(x.target,x.prior);}return Buffer.from(JSON.stringify({ok:false,error:e.message}));}
 finally{if(locked)await rmdir(lock);}
}
