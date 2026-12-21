// Integration check on a locally staged MAL-12 build, with trusted VM graph executor.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {bridgeReply} from '../designer/core/template-renderer-sandbox.mjs';
import {bindProjectRenderer} from '../designer/core/reviewed-renderer.mjs';
import {validateTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {withTemplateRenderer} from '../designer/core/renderer-runtime.mjs';
import {staticRoutes} from '../designer/engines/cbpm-astro-v1/lib/site-project.mjs';
import {verifyFinalPublicationLayout} from '../designer/core/publication-layout-integrity.mjs';
import {zipFiles,verifyManualZips,verifyPublicationRoutes,verifyPublicationManifest} from '../designer/core/website-generator.mjs';
import {createPublicationStages} from '../designer/core/publication-stages.mjs';
import {writeZip} from '../designer/core/project-archive.mjs';
import {preparePrivateImportArchive,stripFurnitureWebsiteData,stripRentalWebsiteData} from '../designer/core/import-storage-runtime.mjs';
import {runModulePublicationPipeline} from '../designer/core/module-publication-pipeline.mjs';
const root=process.argv[2];assert.ok(root);
const site=JSON.parse(await readFile(join(root,'project/website.json')));
const descriptor=validateTemplateDescriptor(JSON.parse(await readFile(join(root,'project/template.json'))));
await bindProjectRenderer(root,descriptor,{executor:script=>JSON.parse(runInNewContext(script,{__wsetBridge:bridgeReply},{timeout:5000}))});
const archive=await readFile(join(root,'exports/01-WWW.zip')),rawPrivate=await readFile(join(root,'exports/02-UTENFOR-WWW.zip')),manifest=JSON.parse(await readFile(join(root,'exports/CBPM-publication-manifest.json')));
const prepared=stripRentalWebsiteData(stripFurnitureWebsiteData(preparePrivateImportArchive(zipFiles(rawPrivate))));
const privateArchive=writeZip([...prepared].map(([name,bytes])=>({name,bytes})),{privateFiles:true});
await withTemplateRenderer(descriptor,async()=>{
 const routes=staticRoutes(site);const raw=zipFiles(archive);
 console.log('RAW layout checked:',verifyFinalPublicationLayout(raw,routes,{furnitureDynamic:false}));
 const processed=await runModulePublicationPipeline({archive,privateArchive,manifest,universalReports:[]},createPublicationStages({site,expectedTemplate:descriptor,projectId:'phase-test',universal:false,zipFiles}),{validate:next=>{verifyManualZips(next.archive,next.privateArchive,site);verifyPublicationManifest(zipFiles(next.archive),next.manifest,zipFiles(next.privateArchive));}});
 const pub=zipFiles(processed.archive);console.log('FINAL layout checked:',verifyFinalPublicationLayout(pub,routes,{checkNamedAssets:!processed.results.securityPlan}));
 verifyPublicationRoutes(pub,site,{structure:false,furnitureDynamic:true});
 for(const r of routes.filter(r=>r.page==='furniture')){assert.ok(pub.has(r.slug+'/index.php'));assert.ok(pub.has(r.slug+'/pakke.php'));}
 assert.ok(pub.has('api/rentals/catalogue.php'));console.log('PASS actual staged public archive: furniture converted, rental API preserved; security and other modules disabled.');
});
