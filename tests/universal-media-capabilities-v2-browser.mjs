import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mediaTags,applyMediaHtml,mediaScript,mediaCss} from '../designer/core/universal-media.mjs';
const dir=process.env.WSET_MEDIA_V2_TEMPLATE_DIR;
const rows=[];for(const e of readdirSync(dir,{withFileTypes:true}).filter(x=>x.isDirectory())){
 const root=join(dir,e.name),template=JSON.parse(readFileSync(join(root,'project/template.json'))),site=JSON.parse(readFileSync(join(root,'project/website.json'))),hero=site.sitePages.find(p=>p.id==='home').sections.find(s=>s.slot==='hero');
 const source=await import(pathToFileURL(join(root,'src/lib/dynamic-site.mjs')).href);const locale=site.defaultLanguage;
 const output={root,name:template.name};for(const mode of ['static','video','slideshow']){Object.assign(hero,{nordicHeroMode:mode,dynamicVideo:'/assets/videos/test.webm',nordicSlide2:'/assets/hero-terrace.webp',nordicSlide3:'/assets/hero-square.webp',nordicInterval:'4',mediaPlaybackRate:'0.75'});const html=source.renderDynamicSite({site,locale,page:'home'}).html;
 output[mode]=`<!doctype html><html lang="${locale}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css">${mediaTags}</head><body>${applyMediaHtml(html,site,'home')}<script defer src="/site.js"></script></body></html>`;
 }rows.push(output);
}console.log(JSON.stringify({rows,mediaScript,mediaCss}));
