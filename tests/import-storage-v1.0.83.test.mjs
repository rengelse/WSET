import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {categoryRoot,FURNITURE_ROOT,normalizeImportDirectories} from '../designer/core/import-storage-layout.mjs';
import {patchPropertyPrivatePHP,patchPropertyImagePHP,patchPropertyCataloguePHP,preparePrivateImportArchive,stripFurnitureWebsiteData} from '../designer/core/import-storage-runtime.mjs';
import {furniturePlan,propertyPlan,websitePlan,sha256} from '../designer/core/server-publication.mjs';
import {writeZip,readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
import {verifyManualZips} from '../designer/core/website-generator.mjs';

const B=s=>Buffer.from(s);
const phpAvailable=spawnSync('php',['-v'],{encoding:'utf8'}).status===0;
const originalPhp=`<?php
function cbpmXmlFolders(): array {return ['New'=>['new_build'=>1],'Existing'=>['new_build'=>0]];}
function cbpmXmlSourceCode(string $folder,string $name):string{return strtolower($folder).'--'.substr($name,0,-4);}
function cbpmXmlFolderForCode(string $code):?string{return str_starts_with($code,'new--')?'New':(str_starts_with($code,'existing--')?'Existing':null);}
function cbpmXmlRoot(string $siteRoot): string {
    $site=realpath($siteRoot);
    if(!$site||!is_dir($site)||is_link($siteRoot))throw new RuntimeException('bad site');
    if(!in_array(basename($site),['public','public_html','www','htdocs'],true))throw new RuntimeException('bad webroot');
    $project=dirname($site);
    $xml=realpath($project.'/storage/imports');
    if(!$xml||is_link($project.'/storage')||is_link($project.'/storage/imports')||!is_dir($xml))throw new RuntimeException('private root missing');
    if(str_starts_with($xml.'/',rtrim($site,'/').'/'))throw new RuntimeException('public data');
    return $xml;
}
function cbpmXmlDiscoverSources(string $siteRoot): array {
    $root=cbpmXmlRoot($siteRoot);
    $sources=[];$seen=[];
    foreach(cbpmXmlFolders() as $folder=>$category){
        $dir=$root.'/'.$folder;
        if(is_link($dir))throw new RuntimeException('bad symlink');
        if(!is_dir($dir))continue;
        foreach(scandir($dir)?:[] as $filename){
            if(!preg_match('/\\.xml$/iD',$filename))continue;
            $path=$dir.'/'.$filename;
            if(is_link($path)||!is_file($path))throw new RuntimeException('bad XML');
            $code=cbpmXmlSourceCode($folder,$filename);
            if(isset($seen[$code]))throw new RuntimeException('Kollisjon mellom XML-filnavn i '.$folder.'/');
            $seen[$code]=true;
            $sources[]=['code'=>$code,'path'=>$path,'folder'=>$folder,'filename'=>$filename,'new_build'=>$category['new_build']];
            if(count($sources)>40)throw new RuntimeException('too many');
        }
    }
    return $sources;
}
function cbpmXmlPathForCode(string $siteRoot,string $code): string {
    $folder=cbpmXmlFolderForCode($code);
    if($folder===null||!preg_match('/^(?:new|existing)--([a-z][a-z0-9-]{0,63})$/D',$code,$m))throw new RuntimeException('bad code');
    $root=cbpmXmlRoot($siteRoot);
    foreach(scandir($root.'/'.$folder)?:[] as $filename){
        if(!preg_match('/\\.xml$/iD',$filename))continue;
        if(cbpmXmlSourceCode($folder,$filename)===$code)return $root.'/'.$folder.'/'.$filename;
    }
    return $root.'/'.$folder.'/'.$m[1].'.xml';
}
`;

test('v1.0.83 private ZIP maps New/Existing under Property and Furniture under Interior, preserving bytes',()=>{
 const old=new Map([['app/properties/cbpm-repository.php',B('php')],['storage/imports/New/',B('')],['storage/imports/New/supplier.xml',B('<xml/>')],['storage/imports/Existing/',B('')],['storage/imports/Existing/images/house/photo.webp',B('image')],['storage/imports/Furniture/',B('')]]);
 const next=normalizeImportDirectories(old);
 assert.equal(next.get('storage/imports/Property/New/supplier.xml').toString(),'<xml/>');
 assert.equal(next.get('storage/imports/Property/Existing/images/house/photo.webp').toString(),'image');
 for(const folder of ['storage/imports/Property/','storage/imports/Property/New/','storage/imports/Property/Existing/','storage/imports/Interior/','storage/imports/Interior/Furniture/'])assert.ok(next.has(folder),folder);
 for(const name of next.keys())assert.doesNotMatch(name,/^storage\/imports\/(?:New|Existing|Furniture)\//);
 assert.deepEqual([...normalizeImportDirectories(next)], [...next]);
 assert.throws(()=>normalizeImportDirectories(new Map([...old,['storage/imports/Property/New/supplier.xml',B('collision')]])),/Kollisjon/);
});

test('v1.0.83 property and furniture transfer plans select only their corresponding private namespace',()=>{
 const xml=B('<?xml version="1.0"?><root/>');
 const property=propertyPlan({result:{entries:[{name:categoryRoot('New')+'supplier.xml',bytes:xml}]},category:'New',accountRoot:'/account',webRoot:'www'});
 assert.equal(property.rows[0].dest,'/account/storage/imports/Property/New/supplier.xml');
 const furniture=furniturePlan({result:{entries:[{name:FURNITURE_ROOT,bytes:B('')},{name:FURNITURE_ROOT+'wset-furniture-catalog.json',bytes:B('{}')}]},accountRoot:'/account',webRoot:'www'});
 assert.ok(furniture.rows.every(x=>x.dest.startsWith('/account/storage/imports/Interior/Furniture')));
 assert.throws(()=>furniturePlan({result:{entries:[{name:'storage/imports/Furniture/wset-furniture-catalog.json',bytes:B('{}')}]},accountRoot:'/account',webRoot:'www'}),/Uventet/);
 assert.throws(()=>propertyPlan({result:{entries:[{name:'storage/imports/New/supplier.xml',bytes:xml}]},category:'New',accountRoot:'/account',webRoot:'www'}),/Uventet/);
});

test('v1.0.83 split website ZIP keeps new empty private directories and excludes furniture package data',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'wset83-split-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const site={sitePages:[{id:'properties',enabled:false}],smartAssistant:{enabled:false}};
 const pub=new Map([['index.html',B('index')],['assets/css/styles.css',B('style')],['assets/js/site.js',B('js')],['assets/images/image.webp',B('image')]]);
 const priv=normalizeImportDirectories(new Map([['app/properties/cbpm-repository.php',B('php')],['storage/imports/New/',B('')],['storage/imports/Existing/',B('')],['storage/imports/Existing/images/',B('')]]));
 verifyManualZips(writeZip([...pub].map(([name,bytes])=>({name,bytes}))),writeZip([...priv].map(([name,bytes])=>({name,bytes})),{privateFiles:true}),site);
 const p=join(dir,'01.zip'),q=join(dir,'02.zip');const publicBytes=writeZip([...pub].map(([name,bytes])=>({name,bytes}))),privateBytes=writeZip([...priv].map(([name,bytes])=>({name,bytes})),{privateFiles:true});
 await writeFile(p,publicBytes);await writeFile(q,privateBytes);
 const plan=await websitePlan({publicZip:p,privateZip:q,digests:[sha256(publicBytes),sha256(privateBytes)],accountRoot:'/account',webRoot:'www'});
 assert.ok(plan.rows.some(x=>x.dest==='/account/storage/imports/Property/Existing'));
 assert.ok(plan.rows.some(x=>x.dest==='/account/storage/imports/Interior/Furniture'));
 assert.ok(!plan.rows.some(x=>x.dest.startsWith('/account/storage/imports/Furniture')));
});

test('v1.0.84 property PHP reads only canonical Property XML folders, never obsolete import paths',async t=>{
 const patched=patchPropertyPrivatePHP(originalPhp);
 assert.equal(patchPropertyPrivatePHP(patched),patched);
 assert.match(patched,/storage\/imports\/Property/);
 if(!phpAvailable){t.skip('PHP CLI unavailable');return;}
 const dir=await mkdtemp(join(tmpdir(),'wset83-php-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const folder of ['www','storage/imports/Existing','storage/imports/New','storage/imports/Property/New','storage/imports/Property/Existing'])await mkdir(join(dir,folder),{recursive:true});
 await writeFile(join(dir,'storage/imports/Existing/supplier.xml'),'OLD');
 await writeFile(join(dir,'storage/imports/New/builds.xml'),'NEW');
 await writeFile(join(dir,'storage/imports/Property/Existing/wset-egne-boliger.xml'),'OWN');
 await writeFile(join(dir,'storage/imports/Existing/wset-egne-boliger.xml'),'OLD-OWN');
 const php=join(dir,'folders.php');await writeFile(php,patched);
 const run=spawnSync('php',['-r',`require ${JSON.stringify(php)}; echo json_encode(cbpmXmlDiscoverSources(${JSON.stringify(join(dir,'www'))}));`],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);const rows=JSON.parse(run.stdout);assert.deepEqual(rows.map(x=>x.code).sort(),['existing--wset-egne-boliger']);
 assert.ok(rows.find(x=>x.code==='existing--wset-egne-boliger').path.includes('/storage/imports/Property/Existing/'));
 const lint=spawnSync('php',['-l',php],{encoding:'utf8'});assert.equal(lint.status,0,lint.stderr);
});

// Regression: v1.0.83 removed the required Furniture/ root while stripping
// separately published data, causing "Privat arkiv mangler: .../Furniture/".
test('v1.0.84 clean website export includes EMPTY Interior/Furniture root without catalogues or package media',()=>{
 const pub=new Map([['index.html',B('<!doctype html><main id="main"></main>')],['assets/css/styles.css',B('body{}')],['assets/js/site.js',B('x')],['assets/images/hero.webp',B('image')]]);
 const raw=new Map([['app/properties/cbpm-repository.php',B('<?php ?>')],['storage/imports/Property/New/',B('')],['storage/imports/Property/Existing/',B('')],['storage/imports/Property/Existing/images/',B('')],['storage/imports/Interior/Furniture/',B('')],['storage/imports/Interior/Furniture/wset-furniture-catalog.json',B('SECRET')],['storage/imports/Interior/Furniture/packages/p-1/package.json',B('SECRET')],['storage/imports/Interior/Furniture/packages/p-1/images/photo.webp',B('SECRET')]]);
 const cleaned=stripFurnitureWebsiteData(preparePrivateImportArchive(raw));
 assert.ok(cleaned.has('storage/imports/Interior/Furniture/'));
 assert.equal(cleaned.get('storage/imports/Interior/Furniture/').length,0);
 assert.ok([...cleaned.keys()].every(name=>!name.startsWith('storage/imports/Interior/Furniture/')||name==='storage/imports/Interior/Furniture/'));
 const publicZip=writeZip([...pub].map(([name,bytes])=>({name,bytes})));
 const privateZip=writeZip([...cleaned].map(([name,bytes])=>({name,bytes})),{privateFiles:true});
 assert.doesNotThrow(()=>verifyManualZips(publicZip,privateZip,{sitePages:[{id:'properties',enabled:false}],smartAssistant:{enabled:false}}));
 const empty=stripFurnitureWebsiteData(preparePrivateImportArchive(new Map([['app/properties/cbpm-repository.php',B('<?php ?>')]])));
 assert.ok(empty.has('storage/imports/Interior/Furniture/'));// First website before ANY furniture import
});
