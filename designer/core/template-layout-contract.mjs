/** Versioned, data-only layout contract. No arbitrary markup, executable code,
 * paths, expressions or registry additions are accepted from a template. */
const modes=['classic','slideshow','dynamic'];
const keys=['version','mode','lightHeader','heroMarker','markerAfterClass','actions','heroArrangement','discovery','discoveryClass'];
export function validateLayout(value){
 const fail=()=>{throw Error('Ugyldig WSET-malkontrakt: layout v1/v2.');};
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(value,k))||![1,2].includes(value.version)||!modes.includes(value.mode))fail();
 for(const key of ['lightHeader','markerAfterClass','actions'])if(typeof value[key]!=='boolean')fail();
 for(const key of ['heroMarker','discoveryClass'])if(typeof value[key]!=='string'||!/^([a-z][a-z0-9-]{0,47})?$/.test(value[key]))fail();
 if(!['standard','editorial'].includes(value.heroArrangement)||!['none','rail','filter','map'].includes(value.discovery))fail();
 if(value.mode!=='dynamic'&&(value.discovery!=='none'||value.discoveryClass||value.heroArrangement!=='standard')||value.mode==='dynamic'&&(value.actions||value.markerAfterClass)||value.mode==='classic'&&(value.lightHeader||value.heroMarker||value.markerAfterClass||value.actions)||value.discovery==='none'&&value.discoveryClass||value.markerAfterClass&&!value.heroMarker)fail();
 return Object.freeze(Object.fromEntries(keys.map(k=>[k,value[k]])));
}
export function compatibleLayoutUpdate(source,target){return source.layout?.version===2&&target.layout?.version===2&&source.renderContract?.version===2&&target.renderContract?.version===2;}
