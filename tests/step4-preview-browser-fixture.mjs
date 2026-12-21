// Isolated test renderer and read-only synthetic register; never used by production.
import {readFile} from 'node:fs/promises';import {join} from 'node:path';
import {nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import {readProjectTemplate} from '../designer/core/template-contract.mjs';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
if(!nativeRoot)throw Error('WSET_TEST_NATIVE_TEMPLATE_ROOT required');
const site=JSON.parse(await readFile(join(nativeRoot,'project/website.json'),'utf8'));const descriptor=await readProjectTemplate(nativeRoot,{executor:trustedExecutor});
const rows=Array.from({length:15},(_,i)=>({id:1000+i,reference:'STEP4-'+i,publication_status:'published',offer_type:'sale',new_build:1,property_type:'Villa',city:i===0?'Torrevieja':'Rojales',province:'Alicante',currency:'GBP',price:123456+i,beds:3,baths:2,built_area:100,plot_area:500,marking:{visible:true,status:'available'},images:[],descriptions:{no:{title:'Villa – '+i,description:'Test'}}}));
const server=await startDesignerPreview({getSite:()=>site,getRoot:()=>nativeRoot,getTemplate:()=>descriptor,readPropertyPreview:async()=>({source:'server',listings:rows,at:'2026-12-12T00:00:00Z'})});
console.log(server.url);process.on('SIGTERM',()=>server.close().then(()=>process.exit(0)));
