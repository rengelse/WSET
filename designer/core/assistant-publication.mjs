import {createHash} from 'node:crypto';
import {publicIdentity} from '../engines/cbpm-astro-v1/lib/assistant-identity.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
// One existing publication postprocessor for both legacy and universal modes.
export function applyAssistantPublication(files,site,manifest,publicPatch=null){
 if(site.smartAssistant?.enabled!==true)return null;
 const identity=publicPatch?publicPatch.identity??null:publicIdentity(site);
 if(identity?.avatar&&!publicPatch){const original=identity.avatar.slice(1),organized='assets/images/'+original.slice('assets/'.length);const path=files.has(organized)?organized:files.has(original)?original:null;if(!path)throw Error('Assistentens avatar mangler i offentlig eksport.');identity.avatar='/'+path;}
 const next=structuredClone(manifest),updated=new Map(files);let count=0,changed=0;
 for(const [path,bytes] of files){if(!/\.html$|^api\/property\/shell\/[^/]+\/[^/]+\.php$/i.test(path))continue;
  const html=bytes.toString('utf8');const re=/(<script\b[^>]*\bid=["']wset-smart-assistant-config["'][^>]*>)([\s\S]*?)(<\/script>)/gi;
  const result=html.replace(re,(_all,open,raw,close)=>{const config=JSON.parse(raw);if(config.preview!==false||config.live!==true||config.endpoint!=='/api/assistant/api.php')throw Error('Uventet AI-konfigurasjon i '+path);count++;if(!identity&&!publicPatch&&!Object.hasOwn(config,'identity')&&!Object.hasOwn(config,'universalPresentation'))return _all;delete config.identity;delete config.universalPresentation;if(identity)config.identity=identity;if(publicPatch){config.defaultLocale=publicPatch.defaultLocale;config.universalPresentation=publicPatch.universalPresentation;}return open+JSON.stringify(config).replace(/</g,'\\u003c')+close;});
  if(result!==html){if(next.files[path]!==hash(bytes))throw Error('Assistent: filhash avviker for '+path);const b=Buffer.from(result);updated.set(path,b);next.files[path]=hash(b);changed++;}
 }
 if((identity||publicPatch)&&!count)throw Error('Nettstedet har ingen publisert AI-konfigurasjon som kan oppdateres.');
 if(!changed&&!publicPatch&&!identity)return null;
 if(updated.has('cbpm-publication-manifest.json'))updated.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(next,null,2)+'\n'));
 return {files:updated,manifest:next,count};
}
export function supportsIdentity(version){const m=/^(\d+)\.(\d+)\.(\d+)(?:-module\.(\d+))?$/.exec(version||'');if(!m)return false;const [a,b,c,n]=m.slice(1).map(Number);return a>1||(a===1&&(b>9||(b===9&&(c>10||(c===10&&(!m[4]||n>=24))))));}
