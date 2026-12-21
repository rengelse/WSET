import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {importLibraryTemplate,createProjectFromTemplate} from '../designer/core/template-library.mjs';
import {readProjectData,persistDesignerProject} from '../designer/core/project-storage.mjs';
const app=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8');
// Test the exact generic model used by the renderer, independent of DOM/IPC.
const model=vm.runInNewContext('('+app.slice(app.indexOf('function pageTreeModel('),app.indexOf(' function renderPagesTree(){')).trim()+')');
const p=(id,parent,group)=>({id,editorParentId:parent,editorGroupId:group,enabled:true,showInNavigation:false,sections:[]});
const flatten=nodes=>Array.from(nodes).flatMap(n=>[...(n.page?[n.page.id]:[]),...flatten(n.children)]);
test('Generic template hierarchy uses explicit parent and group IDs, supports multiple levels and never mutates the model',()=>{
 const site=[p('home'),p('restaurant'),p('menu','restaurant'),p('lunch','menu'),p('privacy',null,'legal'),p('contact')];const before=JSON.stringify(site),m=model(site,[{id:'legal',title:'Legal'}]);assert.deepEqual(Array.from(m.roots,n=>n.key),['page:home','page:restaurant','group:legal','page:contact']);assert.deepEqual(flatten(m.roots),site.map(x=>x.id));assert.equal(m.nodes.get('lunch').parent.page.id,'menu');assert.equal(JSON.stringify(site),before);
});
test('Missing parents and invalid cycles remain reachable; no duplicate rendered pages or hidden orphan records',()=>{
 const site=[p('home'),p('a','b'),p('b','a'),p('c','c'),p('orphan','missing'),p('unknown',null,'missing'),p('valid','orphan'),p('duplicate'),p('duplicate')];const m=model(site,[]);const ids=flatten(m.roots);assert.equal(ids.length,8);assert.equal(new Set(ids).size,8);assert.ok(ids.includes('valid'));assert.equal(m.nodes.get('a').parent,null);assert.equal(m.nodes.get('b').parent,null);assert.equal(m.nodes.get('c').parent,null);
});
test('Templates without hierarchy stay flat, sorted input order preserved',()=>{const list=[p('home'),p('another'),p('last')];assert.deepEqual(flatten(model(list,undefined).roots),list.map(x=>x.id));});
const urls={facebookUrl:'https://www.facebook.com/example',instagramUrl:'https://www.instagram.com/example/',linkedinUrl:'https://www.linkedin.com/company/example/',googleReviewUrl:'https://search.google.com/local/writereview?placeid=example'};
const update=(site,field,value)=>applyEditorCommand(site,{action:'brand:update',field,value}).site;
test('Brand edit commands preserve other fields and accept clearing all four URLs',()=>{const original={brand:{displayName:'Example'},sitePages:[]};let site=original;for(const [f,v] of Object.entries(urls))site=update(site,f,v);assert.deepEqual(site.brand,{...original.brand,...urls});assert.deepEqual(original.brand,{displayName:'Example'});for(const f of Object.keys(urls))site=update(site,f,'');assert.ok(Object.keys(urls).every(f=>site.brand[f]===''));});
test('Unsafe, malformed, or wrong-platform links are rejected without modifying data',()=>{for(const f of Object.keys(urls))for(const v of ['javascript:alert(1)','http://www.facebook.com/example','https://example.org/profile','https://facebook.com.evil.test/example','https://user:pass@www.facebook.com/example','https://www.facebook.com:444/example','https://','https://facebook.com/','https://www.facebook.com/'+ 'x'.repeat(550)]){assert.throws(()=>update({brand:{}},f,v),undefined,`${f}: ${v}`);}for(const v of ['https://g.page/example','https://search.google.com/local/writereview','https://google.com/search?q=example'])assert.throws(()=>update({brand:{}},'googleReviewUrl',v));});
test('Real MAL-12 import, all page and section flags, independent toggle, URL persistence through save and reopen',{skip:!process.env.WSET_MAL12_ARCHIVE},async t=>{
 const root=await mkdtemp(join(tmpdir(),'wset113-'));t.after(()=>rm(root,{recursive:true,force:true}));const libraryRoot=join(root,'library'),projectsDir=join(root,'projects');await mkdir(projectsDir);
 const imported=await importLibraryTemplate({archive:process.env.WSET_MAL12_ARCHIVE,libraryRoot});const project=await createProjectFromTemplate({libraryRoot,key:imported.entry.key,projectsDir});const initial=await readProjectData(project.root);const before=initial.site;assert.equal(before.sitePages.length,34);assert.equal(before.sitePages.filter(x=>x.enabled===true).length,34);assert.equal(before.sitePages.filter(x=>x.editorParentId==='areas').length,15);assert.equal(before.sitePages.filter(x=>x.editorParentId==='rental').length,6);assert.equal(before.sitePages.filter(x=>x.editorGroupId==='legal').length,3);const all=model([...before.sitePages].sort((a,b)=>a.order-b.order),before.editorPageGroups);assert.equal(new Set(flatten(all.roots)).size,34);
 const home=before.sitePages.find(x=>x.id==='home');for(const id of ['home-team','home-cta','home-why','home-buyer-copy'])assert.equal(home.sections.find(x=>x.id===id).enabled,false);
 let site=before;for(const [f,v] of Object.entries(urls))site=update(site,f,v);site=applyEditorCommand(site,{action:'section:update',pageId:'home',id:'home-team',field:'enabled',value:true}).site;site=applyEditorCommand(site,{action:'section:update',pageId:'home',id:'home-team',field:'enabled',value:false}).site;assert.deepEqual(site.sitePages,before.sitePages);assert.deepEqual(site.editorPageGroups,before.editorPageGroups);
 await persistDesignerProject({root:project.root,site,revision:initial.revision});const reopened=await readProjectData(project.root);for(const [f,v] of Object.entries(urls))assert.equal(reopened.site.brand[f],v);assert.deepEqual(reopened.site.sitePages,before.sitePages);assert.deepEqual(reopened.site.editorPageGroups,before.editorPageGroups);
});
