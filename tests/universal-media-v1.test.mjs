import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {mediaOptions,mediaFields,validMediaSetting,mediaAttributes,mediaScript,mediaCss,applyMediaHtml,applyMediaPublication} from '../designer/core/universal-media.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {withTemplateRenderer} from '../designer/core/renderer-runtime.mjs';
import {legacyTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {preparePublicTextPage} from '../designer/core/design-styles.mjs';
import {previewDocument} from '../designer/core/preview-server.mjs';
import {staticRoutes} from '../designer/engines/cbpm-astro-v1/lib/site-project.mjs';
import {verifyPublicationManifest} from '../designer/core/website-generator.mjs';
const hero={id:'hero',type:'template',source:'home',slot:'hero',nordicHeroMode:'video'};
const desc=id=>({...legacyTemplateDescriptor('1.0.0'),id:'property.'+id});
const sample={sitePages:[{id:'home',sections:[hero]}],languages:[]};
const set=(site,field,value,id='hero',renderer='cinematic-estates')=>withTemplateRenderer(desc(renderer),()=>applyEditorCommand(site,{action:'section:update',pageId:'home',id,field,value}).site);
test('Media settings are section-local, validated and resettable; old projects unchanged',()=>{
 const old=structuredClone(sample);let next=old;for(const [key,value] of Object.entries({mediaPlaybackRate:'0.75',mediaFit:'contain',mediaFocus:'bottom-right',mediaOverlay:'30'}))next=set(next,key,value);
 assert.deepEqual(old,sample);assert.match(mediaAttributes(next.sitePages[0].sections[0]),/data-wset-media-rate="0.75"/);assert.equal(set(next,'mediaFit','').sitePages[0].sections[0].mediaFit,undefined);
 for(const [key,value] of [['mediaPlaybackRate','2.1'],['mediaPlaybackRate','NaN'],['mediaFit','"><script>'],['mediaFocus','100%'],['mediaOverlay','85']])assert.throws(()=>set(next,key,value),/Ugyldig/);
 assert.throws(()=>set(old,'mediaPlaybackRate','0.5','hero','mediterranean-premium'),/støttes ikke/);
 assert.equal(mediaOptions.mediaPlaybackRate.length,36);assert(validMediaSetting('mediaPlaybackRate','0.25'));assert(validMediaSetting('mediaPlaybackRate','2'));assert.equal(mediaFields.length,4);
});
test('Attribute projection preserves structure, defaults and order; hidden heroes ignored',()=>{const s=structuredClone(sample);s.sitePages[0].sections=[{...hero,id:'hidden',enabled:false,mediaPlaybackRate:'2'},{...hero,id:'a',mediaPlaybackRate:'0.5'},{...hero,id:'b',mediaPlaybackRate:'1.5'}];const tag='<div class="hero" data-dynamic-hero="true"><p>Hello</p></div>';const out=applyMediaHtml(tag+tag,s,'home',{strict:true});assert.deepEqual([...out.matchAll(/data-wset-media-rate="([^"]+)"/g)].map(x=>x[1]),['0.5','1.5']);assert.equal(out.replace(/ data-wset-media-rate="[^"]+"/g,''),tag+tag);assert.equal(applyMediaHtml(tag,sample,'home'),tag);assert.equal(applyMediaHtml(tag,s,'about'),tag);assert.throws(()=>applyMediaHtml(tag,s,'home',{strict:true}),/samsvarer ikke/);assert.equal(applyMediaHtml(out,s,'home'),out);});
test('Browser runtime sets separate rates, restores rate on metadata and play without triggering playback',()=>{const videos=[0.5,1.75].map(rate=>({rate,video:{playbackRate:1,defaultPlaybackRate:1,events:{},addEventListener(e,f){this.events[e]=f;}}}));const heroes=videos.map(({rate,video})=>({dataset:{wsetMediaRate:String(rate)},querySelector:()=>video}));const context={window:{},document:{querySelectorAll:()=>heroes}};runInNewContext(mediaScript,context);for(const {rate,video} of videos){assert.equal(video.playbackRate,rate);assert.equal(video.defaultPlaybackRate,rate);video.playbackRate=1;video.events.loadedmetadata();assert.equal(video.playbackRate,rate);video.playbackRate=1;video.events.play();assert.equal(video.playbackRate,rate);}assert.match(mediaCss,/object-fit:contain!important/);assert.match(mediaCss,/object-position:right bottom!important/);assert.match(mediaCss,/brightness\(0\.7\)/);});
const dir=process.env.WSET_CURRENCY_TEMPLATE_DIR;
test('Five actual dynamic template sources: same media settings in preview and public HTML, real structure and manifest validation',{skip:!dir},async()=>{
 const archives=readdirSync(dir).filter(n=>/WSET-MAL-(06|07|08|09|10)-/.test(n));assert.equal(archives.length,5);
 for(const name of archives){const root=mkdtempSync(join(tmpdir(),'wset-media-'));try{execFileSync('unzip',['-q',join(dir,name),'-d',root]);const site=JSON.parse(readFileSync(join(root,'project/website.json'))),template=JSON.parse(readFileSync(join(root,'project/template.json')));const section=site.sitePages.find(p=>p.id==='home').sections.find(s=>s.slot==='hero');let changed=site;for(const [field,value] of Object.entries({nordicHeroMode:'video',mediaPlaybackRate:'0.75',mediaFit:'contain',mediaFocus:'top-left',mediaOverlay:'25'}))changed=withTemplateRenderer(template,()=>applyEditorCommand(changed,{action:'section:update',pageId:'home',id:section.id,field,value}).site);
 const source=await import(pathToFileURL(join(root,'src/lib/dynamic-site.mjs')).href);const pub=new Map([['index.html',Buffer.from('redirect')]]);const routes=staticRoutes(changed).filter(r=>r.page==='home');for(const route of routes){const page=source.renderDynamicSite({site:changed,locale:route.locale,page:'home'});const html=`<html lang="${route.locale}"><head></head><body>${page.html}</body></html>`;pub.set(route.slug+'/index.html',Buffer.from(html));withTemplateRenderer(template,()=>preparePublicTextPage(changed,'home',route.locale,html));const preview=withTemplateRenderer(template,()=>previewDocument(changed,route.locale,'home'));assert.match(preview,/data-wset-media-rate="0.75"/);assert.match(preview,/data-wset-media-fit="contain"/);assert.match(preview,/wset-media\/settings.js/);assert.match(preview,/data-video-src=/);}
 const manifest={files:Object.fromEntries([...pub].map(([n,b])=>[n,createHash('sha256').update(b).digest('hex')]))};assert.equal(applyMediaPublication({pub,manifest,site}),false);assert.equal(applyMediaPublication({pub,manifest,site:changed}),true);verifyPublicationManifest(pub,manifest);for(const route of routes){const html=pub.get(route.slug+'/index.html').toString();assert.match(html,/data-wset-media-rate="0.75"/);assert.match(html,/data-wset-media-overlay="25"/);assert.match(html,/wset-media\/settings.js/);assert.match(html,/data-video-src=/);withTemplateRenderer(template,()=>preparePublicTextPage(changed,'home',route.locale,html));}for(const mode of ['static','slideshow']){const modeSite=withTemplateRenderer(template,()=>applyEditorCommand(changed,{action:'section:update',pageId:'home',id:section.id,field:'nordicHeroMode',value:mode}).site);const preview=withTemplateRenderer(template,()=>previewDocument(modeSite,modeSite.defaultLanguage,'home'));assert.match(preview,new RegExp('data-nordic-mode=\"'+mode+'\"'));assert.doesNotMatch(preview,/data-video-src=/);assert.match(preview,/data-wset-media-fit="contain"/);}assert.equal(section.mediaPlaybackRate,undefined);
 }finally{rmSync(root,{recursive:true,force:true});}}
});
