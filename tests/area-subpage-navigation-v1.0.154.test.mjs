import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';

// Run against the actual unpacked MAL-12 v1.0.60, not a synthetic page model.
const root=process.env.WSET_MAL12_ROOT;
const skip=!root;
const load=async()=>({site:JSON.parse(await readFile(join(root,'project/website.json'),'utf8')),renderDynamicSite:(await import(pathToFileURL(resolve(root,'src/lib/dynamic-site.mjs')).href)).renderDynamicSite});
const get=(site,id)=>site.sitePages.find(p=>p.id===id);
const render=(fn,site,page,locale='no')=>fn({site,page,locale,annotate:true}).html;
test('All 15 actual area pages render their own active sections in NO/EN/ES, without overview card IDs',{skip},async()=>{
 const {site,renderDynamicSite:fn}=await load();const children=site.sitePages.filter(p=>p.editorParentId==='areas');assert.equal(children.length,15);
 for(const p of children){assert.equal(p.sections.length,7);for(const locale of ['no','en','es']){
  const html=render(fn,site,p.id,locale);for(const s of p.sections){assert.equal(html.includes(`data-cbpm-section="${s.id}"`),s.enabled!==false,`${p.id}/${locale}/${s.id}`);}
  assert(!html.includes('data-cbpm-section="areas-altea"'));assert(html.includes('data-essence-area-listings='),`${p.id}/${locale}`);
 }}
});
test('Detail edit commands change rendered title, text and gallery captions without changing overview or sibling',{skip},async()=>{
 const {site:original,renderDynamicSite:fn}=await load();const overview=render(fn,original,'areas'),calpe=render(fn,original,'area-calpe');let site=original;
 for(const cmd of [
 {action:'section:update',pageId:'area-altea',id:'area-altea-hero',field:'title',locale:'no',value:'Test av Altea overskrift'},
 {action:'section:update',pageId:'area-altea',id:'area-altea-intro',field:'text',locale:'no',value:'Test av redigert områdeside'},
 {action:'gallery:update',pageId:'area-altea',id:'area-altea-highlights',index:0,field:'caption',locale:'no',value:'Test av galleri'},
 {action:'section:update',pageId:'area-altea',id:'area-altea-hero',field:'image',value:'/assets/essence-altea.webp'},
 {action:'section:update',pageId:'area-altea',id:'area-altea-lifestyle',field:'enabled',value:true}
 ])site=applyEditorCommand(site,cmd).site;
 const html=render(fn,site,'area-altea');for(const value of ['Test av Altea overskrift','Test av redigert områdeside','Test av galleri','/assets/essence-altea.webp','data-cbpm-section="area-altea-lifestyle"','data-essence-area-listings='])assert(html.includes(value),value);
 assert.deepEqual(get(site,'areas'),get(original,'areas'));assert.deepEqual(get(site,'area-calpe'),get(original,'area-calpe'));assert.equal(render(fn,site,'areas'),overview);assert.equal(render(fn,site,'area-calpe'),calpe);assert.equal(render(fn,site,'area-altea','en'),render(fn,{...site,sitePages:site.sitePages.map(p=>p.id==='area-altea'?{...p,sections:p.sections.map(s=>s.id==='area-altea-hero'?{...s,title:get(original,p.id).sections[0].title}:s)}:p)},'area-altea','en'));
});
test('Page SEO and overview card remain independent of child title and sections',{skip},async()=>{
 const {site:original,renderDynamicSite:fn}=await load();let site=applyEditorCommand(original,{action:'page:update',id:'area-altea',field:'seoTitle',locale:'no',value:'Test SEO Altea'}).site;
 site=applyEditorCommand(site,{action:'section:update',pageId:'areas',id:'areas-altea',field:'text',locale:'no',value:'Test av oversiktskort'}).site;
 assert.deepEqual(get(site,'area-altea').sections,get(original,'area-altea').sections);assert.equal(fn({site,page:'area-altea',locale:'no',annotate:true}).title,'Test SEO Altea | '+(site.brand?.shortName||'CBPM'));assert(render(fn,site,'areas').includes('Test av oversiktskort'));assert(!render(fn,site,'area-altea').includes('Test av oversiktskort'));
});
