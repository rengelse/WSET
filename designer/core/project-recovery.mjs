/** Explicit, non-destructive recovery of editable project content. Backups are
 * independent of the template rollback store and never include server credentials. */
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {exportEditableProject,importEditableProject} from './project-archive.mjs';
import {canonicalDirectory,safeProjectPath,inside,samePath} from './safe-project-path.mjs';
import {withProjectLock} from './project-storage.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function createProjectBackup({root,projectId,backupRoot,name,destinationDir}){
 if(!uuid.test(projectId||''))throw Error('Ugyldig prosjekt-ID.');
 const base=await canonicalDirectory(root),dir=destinationDir?await canonicalDirectory(destinationDir):await safeProjectPath(backupRoot,projectId+'/Recovery',{kind:'directory',create:true});
 if(samePath(base,dir)||inside(base,dir))throw Error('Lagre sikkerhetskopien utenfor prosjektmappen.');
 const id=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID();
 const label=String(name||'Nettsted').normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,55)||'Nettsted';
 return withProjectLock(base,()=>exportEditableProject({root:base,destination:join(dir,`WSET-backup-${destinationDir?label+'-':''}${id}.zip`),kind:'project',name,backup:true}));
}
export async function restoreProjectBackup({archive,projectsDir,preserveIdentity=false,existingIds=[],allowProjectArchive=false}){
 return importEditableProject({archive,projectsDir,requireBackup:!allowProjectArchive,requireProject:true,preserveIdentity,existingIds});
}
