import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {heroVideoMarkup} from '../designer/engines/cbpm-astro-v1/lib/hero-video-markup.mjs';
const runtime=readFileSync(new URL('../designer/preview/hero-video.js',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const events=(o={})=>Object.assign(o,{handlers:{},addEventListener(n,cb){(this.handlers[n]??=[]).push(cb)},emit(n,e={}){for(const cb of this.handlers[n]||[])cb(e)}});
function fixture({editor=false,gallery=false,off=false,reduced=false,saveData=false,reject=false}={}){
 const classes=new Set();let loads=0,plays=0;
 const video=events({dataset:{videoSrc:'/assets/videos/test.webm'},paused:true,autoplay:true,getAttribute(n){return this[n]||null},set src(v){this._src=v;loads++},get src(){return this._src},play(){plays++;if(reject)return Promise.reject(Error('blocked'));this.paused=false;this.emit('playing');return Promise.resolve()},pause(){this.paused=true;this.emit('pause')}});
 const hero={querySelector:()=>video,closest:()=>off?hero:null,classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}};
 const control=events({setAttribute(k,v){this[k]=v}});let appended=0;const footer={append(){appended++;}};
 const document=events({hidden:false,body:{dataset:{wsetGallery:String(gallery)}},documentElement:{lang:'no'},querySelectorAll:()=>[hero],querySelector:()=>footer,createElement:()=>control,getElementById:()=>editor||gallery?{}:null});
 const window=events(),motion=events({matches:reduced}),connection=events({saveData});const context={window,document,navigator:{connection},matchMedia:()=>motion};
 runInNewContext(runtime,context);
 return {video,hero,classes,control,document,window,motion,connection,context,appended:()=>appended,loads:()=>loads,plays:()=>plays};
}
test('Markup: autoplay, muted, inline and loop, no controls, safe source only',()=>{
 const html=heroVideoMarkup('/assets/videos/test.webm');assert.match(html,/muted playsinline loop autoplay/);assert.match(html,/data-video-src=/);assert.doesNotMatch(html,/button|controls|\ssrc=/);for(const s of ['https://host/a.mp4','/assets/videos/../x.mp4','/assets/videos/x".mp4'])assert.equal(heroVideoMarkup(s),'');
});
test('Published autoplay, tab resume, no footer control and reduced motion; duplicate script inert',async()=>{
 const f=fixture();await flush();assert.equal(f.video.paused,false);assert(f.video.loop&&f.video.muted&&f.video.playsInline);assert(f.classes.has('dynamic-video-playing'));assert.equal(f.loads(),1);runInNewContext(runtime,f.context);assert.equal(f.plays(),1);
 f.document.hidden=true;f.document.emit('visibilitychange');assert(f.video.paused);assert(!f.classes.size);f.document.hidden=false;f.document.emit('visibilitychange');await flush();assert(!f.video.paused);assert.equal(f.loads(),1);
 assert.equal(f.appended(),0);
 f.motion.matches=true;f.motion.emit('change');assert(f.video.paused);f.motion.matches=false;f.motion.emit('change');await flush();assert(!f.video.paused);
 f.video.emit('error');assert(f.video.paused);assert(!f.classes.size);f.document.emit('visibilitychange');assert(f.video.paused);
});
test('Editor never loads before preview; direct mode switch and fast transition; gallery starts',async()=>{
 const f=fixture({editor:true});assert(f.video.paused);assert.equal(f.loads(),0);assert.equal(f.appended(),0);f.window.emit('wset-hero-preview-mode',{detail:true});f.window.emit('wset-hero-preview-mode',{detail:false});f.window.emit('wset-hero-preview-mode',{detail:true});await flush();assert(!f.video.paused);f.window.emit('wset-hero-preview-mode',{detail:false});assert(f.video.paused);assert.equal(f.appended(),0);const g=fixture({gallery:true});await flush();assert(!g.video.paused);
});
test('Policy gates and denied playback retain fallback',async()=>{
 for(const options of [{off:true},{reduced:true},{saveData:true}]){const f=fixture(options);assert.equal(f.loads(),0);assert(f.video.paused);}
 const f=fixture({reject:true});await flush();assert(f.video.paused);assert(!f.classes.size);assert.equal(f.plays(),1);
});
