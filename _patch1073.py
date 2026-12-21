from pathlib import Path
root=Path('/mnt/data/wset_1073')
def patch(name,old,new,once=True):
 p=root/name; s=p.read_text(); assert old in s,(name,old[:120]); s=s.replace(old,new,1 if once else -1);p.write_text(s)
# Draft photos: after save they are resolved by owner folder, with legacy fallback.
patch('designer/core/property-draft-images.mjs',"import {safeProjectPath,readSafeProjectFile} from './safe-project-path.mjs';", "import {safeProjectPath,readSafeProjectFile} from './safe-project-path.mjs';\nimport {entityRoot,ensureEntityFolders} from './entity-media-storage.mjs';")
patch('designer/core/property-draft-images.mjs',"export async function readDraftImage(root,name){if(typeof name!=='string'||!draftImageName.test(name))throw Error('Ugyldig boligbilde.');return readSafeProjectFile(root,DRAFT_IMAGE_DIR+'/'+name,{maxBytes:15*1024*1024});}\nexport async function verifyDraftPhotos(root,photos=[]){for(const p of photos)await readDraftImage(root,p.file);}", """export async function readDraftImage(root,name,propertyId=null,role='photo'){
 if(typeof name!=='string'||!draftImageName.test(name))throw Error('Ugyldig boligbilde.');
 if(propertyId){
  const folder=entityRoot('properties',propertyId);
  const scoped=`${folder}/${role==='floorplan'?'floorplans':'images'}/${name}`;
  try{return await readSafeProjectFile(root,scoped,{maxBytes:15*1024*1024});}catch(error){if(error.code!=='ENOENT')throw error;}
 }
 return readSafeProjectFile(root,DRAFT_IMAGE_DIR+'/'+name,{maxBytes:15*1024*1024});
}
export async function verifyDraftPhotos(root,photos=[],propertyId=null){for(const p of photos)await readDraftImage(root,p.file,propertyId,p.role);}""")
patch('designer/core/property-draft-images.mjs',"export async function importDraftImages({root,sources,sharpModule}={}){", "export async function importDraftImages({root,sources,sharpModule,propertyId=null}={}){")
patch('designer/core/property-draft-images.mjs',"const sharp=(sharpModule||await import('sharp')).default||sharpModule;const dir=await folder(root,true),created=[],result=[];", "const sharp=(sharpModule||await import('sharp')).default||sharpModule;const dir=propertyId?join(root,await ensureEntityFolders(root,'properties',propertyId),'images'):await folder(root,true),created=[],result=[];")
# p in buildOwnFeed gets property id so sync knows entity owner
patch('designer/core/property-owned-feed.mjs',"photos.push({file:p.file,path});", "photos.push({file:p.file,path,propertyId:r.id,role:p.role});")
patch('designer/core/property-owned-feed.mjs',"const bytes=await readDraftImage(root,photo.file),", "const bytes=await readDraftImage(root,photo.file,photo.propertyId,photo.role),")
patch('designer/main.cjs',"handleAuthorized('wset:property-draft:images',withAuthorization(async({remaining=100}={})=>{", "handleAuthorized('wset:property-draft:images',withAuthorization(async({remaining=100,propertyId=null}={})=>{")
patch('designer/main.cjs',"const photos=await (await import('./core/property-draft-images.mjs')).importDraftImages({root:project.root,sources:chosen.filePaths});", "const photos=await (await import('./core/property-draft-images.mjs')).importDraftImages({root:project.root,sources:chosen.filePaths,propertyId:propertyId&&project.site.propertyDrafts?.items?.some(p=>p.id===propertyId)?propertyId:null});")
patch('designer/main.cjs',"verifyDraftPhotos(project.root,rec.data.photos)", "verifyDraftPhotos(project.root,rec.data.photos,rec.id)")
patch('designer/ui/app.js',"importDraftImages:remaining=>api.propertyDraftImages(remaining)", "importDraftImages:(remaining,propertyId)=>api.propertyDraftImages({remaining,propertyId})")
patch('designer/ui/property-drafts.js',"config.importDraftImages(250-photos().length)", "config.importDraftImages(250-photos().length,id)")
patch('designer/preload.cjs',"propertyDraftImages:remaining=>invoke('wset:property-draft:images',{remaining})", "propertyDraftImages:request=>invoke('wset:property-draft:images',typeof request==='number'?{remaining:request}:request)")
# Preview legacy path plus entity path through stable id lookups
patch('designer/core/preview-server.mjs',"try{send(200,types['.webp'],await readSafeProjectFile(getRoot(),'project/property-draft-images/'+name,{maxBytes:15*1024*1024}),{'Cross-Origin-Resource-Policy':'cross-origin'});}catch{send(404,'text/plain','Not found');}return;", """try{
     const {readDraftImage}=await import('./property-draft-images.mjs');
     const owner=(getSite()?.propertyDrafts?.items||[]).find(p=>p.data?.photos?.some(photo=>photo.file===name));
     const photo=owner?.data?.photos?.find(p=>p.file===name);
     send(200,types['.webp'],await readDraftImage(getRoot(),name,owner?.id,photo?.role),{'Cross-Origin-Resource-Policy':'cross-origin'});
    }catch{send(404,'text/plain','Not found');}return;""")
# Entity materialization happens on committed save. Idempotent and copy-only for rollback safety.
patch('designer/core/project-storage.mjs',"import {syncOwnFeed} from './property-owned-feed.mjs';", "import {syncOwnFeed} from './property-owned-feed.mjs';\nimport {reconcileEntityMedia} from './entity-media-storage.mjs';")
patch('designer/core/project-storage.mjs',"own=await syncOwnFeed(folder,captured);\n   await checkedRevision(folder,revision);", "own=await syncOwnFeed(folder,captured);\n   await reconcileEntityMedia(folder,captured);\n   await checkedRevision(folder,revision);")
patch('designer/core/project-storage.mjs',"await syncOwnFeed(stage,captured);\n   const checked=", "await syncOwnFeed(stage,captured);\n   await reconcileEntityMedia(stage,captured);\n   const checked=")
patch('designer/core/project-storage.mjs',"try{own=await syncOwnFeed(folder,captured);await checkedRevision(folder,revision);}", "try{own=await syncOwnFeed(folder,captured);await reconcileEntityMedia(folder,captured);await checkedRevision(folder,revision);}")
# Media explorer shows entity ownership inferred from real references, no duplicated categories or fake assignments.
patch('designer/core/media-catalog.mjs',"import {renderDynamicSite} from './renderer-runtime.mjs';", "import {renderDynamicSite} from './renderer-runtime.mjs';\nimport {entityMediaAssignments} from './entity-media-storage.mjs';")
patch('designer/core/media-catalog.mjs',"const registered=site.media?.items||[],meta=site.media?.workspace||{},refs=mediaUsage(site),references=mediaReferences(site),usedPaths=new Set();", "const registered=site.media?.items||[],meta=site.media?.workspace||{},refs=mediaUsage(site),references=mediaReferences(site),entities=entityMediaAssignments(site),usedPaths=new Set();")
patch('designer/core/media-catalog.mjs',"return {...m,kind:m.kind||(m.legacy", "return {...m,entities:entities.get(m.src)||[],kind:m.kind||(m.legacy")
patch('designer/ui/app.js',"function mediaCategories(){return [...standardMediaCategories,...(current.site.media?.workspace?.categories||[]).map(c=>[c.id,c.name])];}", """function mediaCategories(){
  const lang=current.site?.defaultLanguage||'no';
  const entityGroups=(current.site?.furnitureCatalog?.packages||[]).map(p=>[`furniture:${p.id}`,'Møbelpakke / '+(typeof p.name==='string'?p.name:p.name?.[lang]||p.name?.no||p.name?.en||p.slug||p.id)]);
  return [...standardMediaCategories,...entityGroups,...(current.site.media?.workspace?.categories||[]).map(c=>[c.id,c.name])];
 }""")
patch('designer/ui/app.js',"(m.categories||[]).includes(id));}","(m.categories||[]).includes(id)||(id.startsWith('furniture:')&&(m.entities||[]).some(e=>id===`furniture:${e.id}`)));}")
patch('designer/ui/app.js',"...(m.categories||[]).map(mediaCategoryName)","...(m.categories||[]).map(mediaCategoryName),...(m.entities||[]).map(e=>e.name)")
# show dynamically inferred tags, do not put into manually writable category selections
patch('designer/ui/app.js',"(m.categories||[]).map(c=>`<small>${esc(mediaCategoryName(c))}</small>`).join('')", "[...(m.categories||[]).map(mediaCategoryName),...(m.entities||[]).map(e=>e.name)].map(c=>`<small>${esc(c)}</small>`).join('')")
# release meta
patch('package.json','"version": "1.0.72"','"version": "1.0.73"')
# other version markers
for p in [root/'designer/ui/index.html',root/'designer/ui/app.js',root/'designer/main.cjs',root/'designer/core/app-packaging.cjs']:
 s=p.read_text(); s=s.replace('v1.0.72','v1.0.73').replace('"1.0.72"','"1.0.73"'); p.write_text(s)
