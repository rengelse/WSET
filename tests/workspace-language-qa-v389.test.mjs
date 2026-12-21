import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {seedFurnitureDemoCatalog,emptyFurnitureCatalog,fillOriginalDemoTranslations} from '../designer/core/furniture-catalog.mjs';
import {buildFurniturePrivateFiles} from '../designer/core/furniture-private-publication.mjs';
import {nativeTest} from './helpers/native-test-renderer.mjs';
import catalog from '../designer/engines/cbpm-astro-v1/lib/default-ui-catalog.json' with {type:'json'};
const langs=['no','en','es','de','fr','sv','nl'];
const fixture=()=>{
 const s=JSON.parse(readFileSync(new URL('./fixtures/website-seed.json',import.meta.url)));
 s.languages=langs.map(code=>({code,name:code,enabled:true}));
 s.furnitureCatalog=emptyFurnitureCatalog();seedFurnitureDemoCatalog(s,s.furnitureCatalog,{localize:false});
 const p=s.sitePages.find(p=>p.id==='furniture');if(p){p.enabled=true;p.sections=[]}else s.sitePages.push({id:'furniture',slug:'mobler-interior',enabled:true,sections:[]});
 return s;
};
test('LANG-QA01 every system key exists in seven audited locales; manual text and explicit empty remain intact',()=>{
 const s=fixture();s.i18n.ui.fr={'ui.furniture.view':'Texte manuel','ui.furniture.quote':''};const before=structuredClone(s);
 for(const l of langs)for(const k of Object.keys(catalog.en))assert(catalog[l][k]?.trim(),l+':'+k);
 const result=migrateProjectForDesigner(s);assert.equal(result.i18n.ui.fr['ui.furniture.view'],'Texte manuel');assert.equal(result.i18n.ui.fr['ui.furniture.quote'],'');assert.deepEqual(s,before);
});
test('LANG-QA03 original demo content receives missing translations, edited and real data are not replaced',()=>{
 const s=fixture(),p=s.furnitureCatalog.packages[0];p.summary.fr='Résumé personnalisé';p.rooms[0].items[0].label.en='Custom sofa';p.rooms[0].items[1].label.fr='';
 const real=structuredClone(s.furnitureCatalog.packages[1]);real.isDemo=false;real.id='real-package';s.furnitureCatalog.packages.push(real);
 const result=migrateProjectForDesigner(s),demo=result.furnitureCatalog.packages[0];
 assert.equal(demo.summary.fr,'Résumé personnalisé');assert.equal(demo.rooms[0].title.sv,'Vardagsrum');assert.equal(demo.rooms[0].items[0].label.de,undefined);assert.equal(demo.rooms[0].items[1].label.fr,'');assert.deepEqual(result.furnitureCatalog.packages.at(-1),real);
 assert(demo.description.nl);assert.deepEqual(result,migrateProjectForDesigner(result));
});
test('LANG-QA03/05 native private fragments use localized labels and sample content, without changing original project',nativeTest(async()=>{
 const s=fixture(),p=s.furnitureCatalog.packages[0];p.summary.fr='Résumé personnalisé';const before=structuredClone(s);
 const built=await buildFurniturePrivateFiles(s,async()=>Buffer.from('test-image'),{selectedIds:[p.id]});
 const files=built.files??built;
 const entries=[...files.entries()].filter(([k])=>k.includes('/fragments/'));
 assert.equal(entries.length,14);
 const fr=entries.find(([k])=>k.endsWith('/fr/detail.html'))[1].toString();
 const sv=entries.find(([k])=>k.endsWith('/sv/card.html'))[1].toString();
 assert(fr.includes('Résumé personnalisé'));assert(fr.includes('Salon'));assert(sv.includes('Visa paketet'));assert.deepEqual(s,before);
}));
test('LANG-QA05 actual MAL archive is recognized from the local template folder without license package synchronization',{skip:!process.env.WSET_TEST_NATIVE_TEMPLATE_ZIP},async t=>{
 const {mkdtemp,mkdir,readFile,writeFile,rm}=await import('node:fs/promises');
 const {join}=await import('node:path'),{tmpdir}=await import('node:os'),{createHash}=await import('node:crypto');
 const {createFolderTemplateLibrary}=await import('../designer/core/folder-template-library.mjs');
 const {runtimeReference}=await import('../designer/core/template-property-runtime.mjs');
 const base=await mkdtemp(join(tmpdir(),'wset389-local-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const dir=join(base,'templates');await mkdir(dir);
 const bytes=await readFile(process.env.WSET_TEST_NATIVE_TEMPLATE_ZIP);
 await writeFile(join(dir,'MAL-12-v1.0.117.zip'),bytes);
 const ref={id:'property.mediterranean-essence',version:'1.0.117',digest:createHash('sha256').update(bytes).digest('hex')};
 const {licensedLibrary}=await import('../designer/core/licensed-template-delivery.mjs');
 const raw=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')});
 const lib=licensedLibrary(raw,()=>[ref.id]);
 assert.deepEqual(runtimeReference(await lib.runtimeProfile(ref)),{...ref,trust:'local'});
});
