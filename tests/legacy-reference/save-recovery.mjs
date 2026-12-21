/** Durable intent for the two-part saved model/managed XML commit. Never
 * overwrites an unexpected external revision or an unrelated supplier feed. */
import {createHash,randomUUID} from 'node:crypto';
import {writeFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {safeProjectPath,readSafeProjectFile} from '../../designer/core/safe-project-path.mjs';
import {buildOwnFeed,ownFeedCategories,OWN_FEED} from './property-owned-feed.mjs';
export const SAVE_JOURNAL='.wset-save-journal.json';
const feedPath='project/property-feeds/Existing/'+OWN_FEED,marker='<!-- WSET managed own-property feed v1 -->';
const sha=b=>b===null?null:createHash('sha256').update(b).digest('hex');
const validHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const MAX=32*1024*1024;
async function optional(root,path,maxBytes){try{return await readSafeProjectFile(root,path,{maxBytes});}catch(e){if(e.code==='ENOENT')return null;throw e;}}
export async function readSaveJournal(root){const raw=await optional(root,'project/'+SAVE_JOURNAL,MAX*4);if(!raw)return null;const j=JSON.parse(raw.toString('utf8'));if(![1,2].includes(j.schema)||!validHash(j.before)||!validHash(j.after))throw Error('Ugyldig gjenopprettingsjournal.');const entries=j.schema===1?[{category:'Existing',previousFeed:j.previousFeed,nextFeed:j.nextFeed}]:j.feeds;if(!Array.isArray(entries)||!entries.length||entries.length>2||new Set(entries.map(e=>e.category)).size!==entries.length)throw Error('Ugyldig boligjournal.');const feeds=entries.map(e=>{if(!['New','Existing'].includes(e.category)||!(e.nextFeed===null||validHash(e.nextFeed))||!(e.previousFeed===null||typeof e.previousFeed==='string'))throw Error('Ugyldig boligjournal.');const previous=e.previousFeed===null?null:Buffer.from(e.previousFeed,'base64');if(previous&&(previous.length>MAX||!previous.toString('utf8').includes(marker)))throw Error('Ugyldig tidligere boligfil i journal.');return {...e,previous};});return {...j,feeds,previous:feeds[0].previous};}
export async function stageSaveJournal(root,site,before,after){
 const feeds=[];for(const category of ownFeedCategories(site)){const previous=await optional(root,'project/property-feeds/'+category+'/'+OWN_FEED,MAX);if(previous&&!previous.toString('utf8').includes(marker))throw Error('Reservert boligfil inneholder ikke WSET-data.');const next=buildOwnFeed(site,category).bytes;if(next&&next.length>MAX)throw Error('Generert XML er for stor for sikker lagring.');feeds.push({category,previousFeed:previous?.toString('base64')??null,nextFeed:sha(next)});}if(!feeds.length)return false;
 const dir=await safeProjectPath(root,'project',{kind:'directory'}),tmp=join(dir,'.wset-save-stage-'+randomUUID()+'.tmp');const journal=feeds.length===1&&feeds[0].category==='Existing'?{schema:1,before,after,previousFeed:feeds[0].previousFeed,nextFeed:feeds[0].nextFeed}:{schema:2,before,after,feeds};
 try{await writeFile(tmp,JSON.stringify(journal),{flag:'wx',flush:true,mode:0o600});await rename(tmp,join(dir,SAVE_JOURNAL));}finally{await rm(tmp,{force:true});}return true;
}
export async function clearSaveJournal(root){const dir=await safeProjectPath(root,'project',{kind:'directory'});await rm(join(dir,SAVE_JOURNAL),{force:true});}
export async function recoverSaveJournal(root){
 const j=await readSaveJournal(root);if(!j)return {recovered:false};
 const rev=sha(await readSafeProjectFile(root,'project/website.json',{maxBytes:20*1024*1024}));
 if(rev!==j.before&&rev!==j.after)throw Error('Prosjektmodellen er endret utenfor WSET. Automatisk gjenoppretting er blokkert.');
 const states=[];for(const f of j.feeds){const current=await optional(root,'project/property-feeds/'+f.category+'/'+OWN_FEED,MAX),actual=sha(current),prior=sha(f.previous);if(actual!==prior&&actual!==f.nextFeed)throw Error('Boligfilen er endret utenfor WSET. Automatisk gjenoppretting er blokkert.');states.push({...f,actual,prior});}
 const committed=rev===j.after&&(j.after!==j.before||states.every(f=>f.actual===f.nextFeed));if(committed&&states.some(f=>f.actual!==f.nextFeed))throw Error('Lagret prosjekt og boligfil samsvarer ikke. Bruk sikkerhetskopien.');
 for(const f of states)if(!committed&&f.actual!==f.prior){const dir=await safeProjectPath(root,'project/property-feeds/'+f.category,{kind:'directory',create:true}),file=join(dir,OWN_FEED);if(f.previous){const tmp=join(dir,'.wset-save-stage-'+randomUUID()+'.tmp');try{await writeFile(tmp,f.previous,{flag:'wx',flush:true});await rename(tmp,file);}finally{await rm(tmp,{force:true});}}else await rm(file);}
 await clearSaveJournal(root);return {recovered:true,committed};
}

export {assertNoLegacySaveJournal} from '../../designer/core/legacy-save-journal-guard.mjs';
