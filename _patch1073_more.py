from pathlib import Path
root=Path('/mnt/data/wset_1073')
def patch(filename,old,new):
 p=root/filename;s=p.read_text();assert old in s,(filename,old[:100]);s=s.replace(old,new,1);p.write_text(s)
patch('designer/core/media-library.mjs',"import {safeProjectPath} from './safe-project-path.mjs';", "import {safeProjectPath} from './safe-project-path.mjs';\nimport {entityRoot,ensureEntityFolders} from './entity-media-storage.mjs';")
patch('designer/core/media-library.mjs',"export async function importProjectImage({root,source,focusX=50,focusY=50,sharpModule}={}){", "export async function importProjectImage({root,source,focusX=50,focusY=50,sharpModule,entity=null}={}){")
patch('designer/core/media-library.mjs',"const originals=await safeProjectPath(root,'project/media/originals',{kind:'directory',create:true});", """const originDir=entity?`${await ensureEntityFolders(root,entity.kind==='furniture'?'furniture':'invalid',entity.id)}/images/originals`:'project/media/originals';
 const originals=await safeProjectPath(root,originDir,{kind:'directory',create:true});""")
patch('designer/core/media-library.mjs',"return {id,src:'/assets/'+id+'.webp',original:'project/media/originals/'+originalFile,", "return {id,src:'/assets/'+id+'.webp',original:originDir+'/'+originalFile,...(entity?{entity:{kind:'furniture',id:entity.id}}:{}),")
patch('designer/core/media-library.mjs',"if(!item||!/^project\\/media\\/originals\\/[a-zA-Z0-9_-]+\\.(?:jpg|jpeg|png|webp|avif|tif|tiff)$/.test(item.original||''))", "if(!item||!/^project\\/media\\/(?:originals|furniture\\/[a-z0-9_-]{1,100}\\/images\\/originals)\\/[a-zA-Z0-9_-]+\\.(?:jpg|jpeg|png|webp|avif|tif|tiff)$/i.test(item.original||''))")
patch('designer/core/media-library.mjs',"const updated=await importProjectImage({root,source:original,focusX,focusY,sharpModule});", "const updated=await importProjectImage({root,source:original,focusX,focusY,sharpModule,entity:item.entity});")
patch('designer/core/media-catalog.mjs',"/^project\\/media\\/originals\\/[a-zA-Z0-9_-]+\\.(?:jpg|jpeg|png|webp|avif|tif|tiff|svg)$/.test(item.original||'')", "/^project\\/media\\/(?:originals|furniture\\/[a-z0-9_-]{1,100}\\/images\\/originals)\\/[a-zA-Z0-9_-]+\\.(?:jpg|jpeg|png|webp|avif|tif|tiff|svg)$/i.test(item.original||'')")
patch('designer/main.cjs',"if(!item||!/^project\\/media\\/originals\\/[a-zA-Z0-9_-]+\\.(?:jpg|jpeg|png|webp|avif|tif|tiff|svg)$/.test(item.original||''))", "if(!item||!/^project\\/media\\/(?:originals|furniture\\/[a-z0-9_-]{1,100}\\/images\\/originals)\\/[a-zA-Z0-9_-]+\\.(?:jpg|jpeg|png|webp|avif|tif|tiff|svg)$/i.test(item.original||''))")
patch('designer/core/entity-media-storage.mjs',"for(const p of site.furnitureCatalog?.packages||[]){\n  if(!furnitureId.test(p.id))continue;", "for(const p of site.furnitureCatalog?.packages||[]){\n  if(!furnitureId.test(p.id))continue;")
patch('designer/core/entity-media-storage.mjs'," return map;\n}", """ for(const media of site.media?.items||[]){
  const entity=media.entity;
  if(entity?.kind!=='furniture'||!furnitureId.test(entity.id))continue;
  const p=(site.furnitureCatalog?.packages||[]).find(x=>x.id===entity.id);
  if(!p)continue;
  const display=p.title||p.name,name=typeof display==='string'?display:display?.[site.defaultLanguage]||display?.no||display?.en||p.slug||p.id;
  add(media.src,'furniture',p.id,name);
 }
 return map;
}""")
# Protected per-entity import, while the user can import photos normally elsewhere.
patch('designer/main.cjs',"handleAuthorized('cbpm:media:batch',withAuthorization(async({logo=false}={})=>{", "handleAuthorized('cbpm:media:batch',withAuthorization(async({logo=false,entity=null}={})=>{")
patch('designer/main.cjs',"const {importProjectImage,importProjectLogo}=await import('./core/media-library.mjs');const uploaded=[],errors=[];", """if(entity&&(logo||entity.kind!=='furniture'||!project.site.furnitureCatalog?.packages?.some(p=>p.id===entity.id)))throw Error('Velg en gyldig møbelpakke før bildeimport.');
  const {importProjectImage,importProjectLogo}=await import('./core/media-library.mjs');const uploaded=[],errors=[];""")
patch('designer/main.cjs',"({root:project.root,source});if(loaded!==project)break;const next=ops.applyEditorCommand", "({root:project.root,source,...(entity?{entity}: {})});if(loaded!==project)break;const next=ops.applyEditorCommand")
patch('designer/ui/app.js',"const result=await api.mediaBatch({logo:action==='import-logo'});", "const result=await api.mediaBatch({logo:action==='import-logo',...(importCategory.startsWith('furniture:')?{entity:{kind:'furniture',id:importCategory.slice('furniture:'.length)}}:{})});")
patch('designer/ui/app.js',"if(!['all','uncategorized'].includes(importCategory))for(const item of imported)", "if(!['all','uncategorized'].includes(importCategory)&&!importCategory.startsWith('furniture:')&&!importCategory.startsWith('property:'))for(const item of imported)")
# Explicit safe copy-only migration triggered from Medier, independent of project data write.
patch('designer/preload.cjs',"mediaList:()=>invoke('cbpm:media:list'),", "mediaList:()=>invoke('cbpm:media:list'),\n  mediaOrganize:()=>invoke('wset:media:organize'),")
patch('designer/main.cjs',"handleAuthorized('cbpm:media:list',withAuthorization(async()=>{", """handleAuthorized('wset:media:organize',withAuthorization(async()=>{
  const project=loaded,site=project.site;
  const {reconcileEntityMedia}=await import('./core/entity-media-storage.mjs');
  const result=await reconcileEntityMedia(project.root,site);
  if(loaded!==project||project.site!==site)throw Error('Prosjektet ble endret under organisering.');
  return result;
 }));
 handleAuthorized('cbpm:media:list',withAuthorization(async()=>{""")
patch('designer/ui/app.js',"<button class=\"btn btn-outline\" data-mw-action=\"import-logo\"", "<button class=\"btn btn-outline\" data-mw-action=\"organize\" title=\"Organiser eksisterende møbel- og boligmedier uten å slette eldre filer\">Organiser mapper</button><button class=\"btn btn-outline\" data-mw-action=\"import-logo\"")
patch('designer/ui/app.js',"if(action==='close-detail'){mediaId=null;renderMediaWorkspace();return;}", """if(action==='close-detail'){mediaId=null;renderMediaWorkspace();return;}
  if(action==='organize'){
   if(mediaBusy)return;mediaBusy=true;renderMediaWorkspace();
   try{const result=await api.mediaOrganize();if(!sameProject(projectAtStart))return;
    media=await api.mediaList();toast(`Mapper kontrollert for ${result.entities} enheter. ${result.copied} filer kopiert uten sletting.`);}
   catch(error){toast(error.message||String(error),true);}
   finally{mediaBusy=false;if(area==='media'&&sameProject(projectAtStart))renderMediaWorkspace();}
   return;
  }""")
