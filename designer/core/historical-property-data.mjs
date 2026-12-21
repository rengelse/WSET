/** Historical property records are retained in the original JSON on disk for
 * archive/migration only. Never give them to the active editor or allow a local
 * save to add, change or remove them. The caller must use a revision-checked
 * original when merging, so preservation is part of the same atomic commit. */
export const historicalPropertyFields=Object.freeze(['propertyDrafts','propertyMarkings','propertyDevelopments']);
export function activeProjectModel(site){
 const copy={...site};for(const field of historicalPropertyFields)delete copy[field];return copy;
}
export function preserveHistoricalPropertyData(site,original){
 for(const field of historicalPropertyFields)if(Object.hasOwn(site,field))throw Object.assign(Error('Historiske eiendomsdata kan ikke endres lokalt. Bruk Property Service.'),{code:'WSET_HISTORICAL_PROPERTY_READ_ONLY'});
 const merged={...site};for(const field of historicalPropertyFields)if(Object.hasOwn(original,field))merged[field]=original[field];return merged;
}
