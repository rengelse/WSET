import {safeProjectPath} from './safe-project-path.mjs';
export const SAVE_JOURNAL='.wset-save-journal.json';
/** Native projects never replay a legacy XML transaction. Preserve the journal
 * and all historical files verbatim for an explicit migration/recovery review.
 * Even a malformed journal must not be silently removed or ignored. */
export async function assertNoLegacySaveJournal(root){
 try{await safeProjectPath(root,'project/'+SAVE_JOURNAL);}catch(error){if(error.code==='ENOENT')return;throw error;}
 throw Object.assign(Error('En eldre XML-lagringsjournal finnes. Ingen boligfiler er endret. Bevar prosjektet og avklar migrering/gjenoppretting før videre lagring.'),{code:'WSET_LEGACY_SAVE_JOURNAL'});
}
