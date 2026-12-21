/** Production website archives must never contain property test fixtures. */
export function isPropertyTestArtifact(name){
 const n=String(name).replaceAll('\\','/').toLowerCase();
 return /(?:^|\/)(?:tests|fixtures|universal-property-feeds)(?:\/|$)/.test(n)||/(?:^|\/)(?:kyero-3\.xml|redsp-[34]\.xml|redsp-kyero-preview\.json)$/.test(n);
}
export function assertNoPropertyTestArtifacts(...archives){
 for(const archive of archives)for(const name of archive.keys())if(isPropertyTestArtifact(name))throw Error('Testdata i nettstedspakken: '+name);
}
