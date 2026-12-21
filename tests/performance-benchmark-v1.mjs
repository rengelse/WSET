import {performance} from 'node:perf_hooks';
import {parseKyeroXML,exampleOwnXML} from '../designer/core/property-xml.mjs';
import {createFeedParseCache} from './legacy-reference/local-property-catalog.mjs';
import {createFolderTemplateLibrary as newLib} from '../designer/core/folder-template-library.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const [baseline,fixtures]=process.argv.slice(2);if(!baseline||!fixtures)throw Error('Usage: node tests/performance-benchmark-v1.mjs <unpacked-v1.0.23> <template-zip-directory>');
const {createFolderTemplateLibrary:oldLib}=await import(pathToFileURL(resolve(baseline,'designer/core/folder-template-library.mjs')).href);
import {mkdtemp,mkdir,readdir,copyFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const root=await mkdtemp(join(tmpdir(),'wset-benchmark-'));const lib=join(root,'library');await mkdir(lib);
try{
 for(const name of (await readdir(fixtures)).filter(x=>/^(CBPM-WSET-MAL-|WSET-MAL-).*\.zip$/.test(x)))await copyFile(join(fixtures,name),join(lib,name));
 const a=oldLib({getRoot:()=>lib,scratchRoot:join(root,'old')}),b=newLib({getRoot:()=>lib,scratchRoot:join(root,'new')});
 const A=await a.list(),B=await b.list();assert.deepEqual(A.items,B.items);const items=A.items;assert.equal(items.length,10);
 const times=[];for(let i=0;i<5;i++){let s=performance.now();const aa=await Promise.all(items.map(e=>a.previews(e.key)));const old=performance.now()-s;s=performance.now();const bb=await Promise.all(items.map(e=>b.previews(e.key,e.digest)));const next=performance.now()-s;assert.deepEqual(aa,bb);times.push({oldMs:old,newMs:next});}
 console.log(JSON.stringify({benchmark:'warm gallery previews, ten actual ZIPs, five rounds',times}));
 const one=exampleOwnXML().match(/<property>[\s\S]*?<\/property>/)[0];const xml='<root><kyero><feed_version>3</feed_version></kyero>'+Array.from({length:1000},(_,i)=>one.replace('egen-001','egen-'+i).replaceAll('CBPM-001','CBPM-'+i)).join('')+'</root>',bytes=Buffer.from(xml),sourceCode='existing--bench',c=createFeedParseCache();const sample=c.read(bytes,sourceCode);assert.equal(sample.length,1000);
 const t=[];for(let i=0;i<10;i++){let s=performance.now();const x=parseKyeroXML(bytes.toString('utf8'),{sourceCode});const old=performance.now()-s;s=performance.now();const y=c.read(bytes,sourceCode);const next=performance.now()-s;assert.deepEqual(x,y);t.push({oldMs:old,newMs:next});}
 console.log(JSON.stringify({benchmark:'synthetic 1000-property XML warm parse only, ten rounds',bytes:bytes.length,times:t}));
}finally{await rm(root,{recursive:true,force:true});}
