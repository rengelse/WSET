import {nativeTest} from './native-test-renderer.mjs';
import {activeRenderer} from '../../designer/core/renderer-runtime.mjs';
export async function nativeFurniturePages(pub,site){
 await nativeTest(()=>{for(const l of site.languages.filter(l=>l.enabled)){
 const path=`${l.code}/mobler-interior/index.html`;
 const html=pub.get(`${l.code}/index.html`)?.toString();
 if(!html||!/<main id="main">[\s\S]*?<\/main>/.test(html))throw Error('Missing test HTML shell');
 const result=activeRenderer().renderFurnitureMain(site,l.code,'furniture');
 pub.set(path,Buffer.from(html.replace(/<main id="main">[\s\S]*?<\/main>/,result.html)));
 }})();
}
