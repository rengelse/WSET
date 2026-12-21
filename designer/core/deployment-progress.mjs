/** Observational progress only. No paths, contents, credentials or errors in events. */
const phases=new Set(['prepare','target','ownership','backup-scan','ownership-files','integration','runtime','manifest','approval','staging','recheck','activation','final-verify','rollback','cleanup','private-action','https']);
export function reportProgress(observer,stage,fields={}){
 if(typeof observer!=='function'||!phases.has(stage))return;
 const data={stage};for(const key of ['done','total','uploadedBytes','updated','unchanged','missing','removed','added','verifiedFiles','candidate','candidates'])if(Number.isSafeInteger(fields[key])&&fields[key]>=0)data[key]=fields[key];
 if(data.done!==undefined&&(data.total===undefined||data.done>data.total)){delete data.done;delete data.total;}
 try{observer(data);}catch{/* Feedback must never alter server operations. */}
}
