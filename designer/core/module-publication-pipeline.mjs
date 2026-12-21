/** Host-owned ordered publication pipeline. Imported modules do not register JS functions. */
export const PUBLICATION_PHASES=Object.freeze(['assemble','finalizePackage','protect','beforeValidate']);
export async function runModulePublicationPipeline(input,stages,{validate=()=>{}}={}){
 if(!Array.isArray(stages))throw Error('Ugyldig produksjonsplan.');
 const ids=new Set();for(const stage of stages){if(typeof stage.id!=='string'||!stage.id||ids.has(stage.id)||!PUBLICATION_PHASES.includes(stage.phase)||typeof stage.run!=='function')throw Error('Ugyldig produksjonstrinn.');ids.add(stage.id);}
 let state={archive:Buffer.from(input.archive),privateArchive:Buffer.from(input.privateArchive),manifest:structuredClone(input.manifest),universalReports:structuredClone(input.universalReports||[]),results:{}};
 for(const phase of PUBLICATION_PHASES){for(const stage of stages.filter(s=>s.phase===phase)){
  const next=await stage.run(state);if(next===null||next===undefined)continue;
  if(!Buffer.isBuffer(next.archive)||!Buffer.isBuffer(next.privateArchive)||!next.manifest||!Array.isArray(next.universalReports))throw Error('Ugyldig produksjonsresultat: '+stage.id);
  await validate(next,{id:stage.id,phase});state=next;
 }}
 return state;
}
