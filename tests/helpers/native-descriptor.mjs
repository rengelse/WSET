// Declarative test metadata only. No renderer binding, no legacy runtime.
// This descriptor is based on MAL-12 v1.0.56, with version/identity overrides
// only where metadata logic (rather than native source) is the subject under test.
export function nativeDescriptor(version='1.0.56'){
 return {schema:'wset-template-v1',contractVersion:1,id:'property.mediterranean-essence',name:'Mediterranean Essence',category:'property',subcategory:'property-management',engine:'cbpm-astro-v1',templateVersion:version,layout:{version:2,mode:'dynamic',lightHeader:false,heroMarker:'mediterranean-essence',markerAfterClass:false,actions:false,heroArrangement:'standard',discovery:'rail',discoveryClass:'essence-discovery'},renderContract:{version:2,runtime:'isolated-js'}};
}
