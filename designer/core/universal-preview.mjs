import {universalId,validateUniversalSettings,reviewedPublicSettings} from './universal-module-contract.mjs';
import {moduleReference,selectedProgramModule} from './module-library.mjs';
import {assertBackendApproved} from './universal-backend.mjs';
import {moduleAssetTags} from './universal-website-assets.mjs';
/** Resolve only selected, signed, trusted, explicitly preview-approved modules.
 * Missing/revoked/invalid modules are omitted so the core preview stays usable.
 * Never expose PHP, private resources, runtime WASM, signatures or library paths. */
export async function resolvePreviewAssets(libraryRoot,site){
 const files=new Map(),data=new Map(),tags=[],issues=[];
 if(!libraryRoot)return {files,data,tags,issues};
 const config=site?.universalModules;
 if(!config||typeof config!=='object'||Array.isArray(config)||Object.keys(config).length>50)return {files,data,tags,issues};
 for(const id of Object.keys(config).sort()){
  if(!universalId(id)||config[id]?.enabled!==true)continue;
  try{
   const selected=await selectedProgramModule({libraryRoot,id});
   if(!selected||selected.manifest.website?.preview!==true)continue;
   await assertBackendApproved(libraryRoot,moduleReference(selected),selected.files,'preview');
   const settings=validateUniversalSettings(selected.manifest,config[id].settings,site);
   const base=`/assets/wset-modules/${id}/`;
   const assets=selected.manifest.assets.map(n=>[base+n.slice(7),{mime:n.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',bytes:selected.files.get(n)}]);
   files.set(base+'settings.json',{mime:'application/json; charset=utf-8',bytes:Buffer.from(JSON.stringify(reviewedPublicSettings(selected,settings,site))+'\n')});
   for(const [path,asset] of assets)files.set(path,asset);
   const mime={json:'application/json',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',avif:'image/avif',gif:'image/gif',ico:'image/x-icon',woff2:'font/woff2'};for(const n of selected.manifest.resources||[])if(n.startsWith('resources/'))files.set(base+n.slice(10),{mime:mime[n.split('.').at(-1)],bytes:selected.files.get(n)});
   for(const source of selected.manifest.website.previewData||[])data.set(`/__wset-module-data/${id}/${source.name}`,source);
   tags.push(...moduleAssetTags(selected.manifest));
  }catch{issues.push(id);}
 }
 return {files,data,tags,issues};
}
