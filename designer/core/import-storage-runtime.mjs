import {signedRuntimeResult} from './template-property-runtime.mjs';
import {assertPropertyGateway} from './property-service-publication.mjs';
import {createHash} from 'node:crypto';
/** Compile the bundled PHP template to the canonical private import paths.
 * The generated website supports only the v1.0.84 deployment hierarchy.
 */
import {normalizeImportDirectories,categoryRoot,RENTALS_ROOT,RENTAL_IMPORT_DIRS} from './import-storage-layout.mjs';

const folderHelper=`function cbpmXmlCategoryDirs(string $root,string $folder): array {
    if (!in_array($folder,['New','Existing'],true)) throw new RuntimeException('Invalid XML category.');
    $dir=$root.'/'.$folder;
    if (is_link($dir)) throw new RuntimeException('Unsafe XML directory.');
    return is_dir($dir) ? [$dir] : [];
}
function cbpmXmlCategoryDir(string $root,string $folder): string {
    return $root.'/'.$folder;
}
`;
const single=(text,before,after,path)=>{
 if(!text.includes(before))throw Error('Ukjent PHP-runtime ('+path+'): '+before.slice(0,55));
 return text.replace(before,after);
};
export function patchPropertyPrivatePHP(source){
 let text=String(source);if(text.includes('WSET-import-architecture-v1.0.84'))return text;const identifier='function cbpmXmlRoot(string $siteRoot): string {';
 if(!text.includes(identifier))throw Error('Nettsidemalens XML-leser mangler.');
 text=single(text,"$xml=realpath($project.'/storage/imports');", "$xml=realpath($project.'/storage/imports/Property');",'cbpmXmlRoot');
 text=single(text,"is_link($project.'/storage/imports')||!is_dir($xml)","is_link($project.'/storage/imports')||is_link($project.'/storage/imports/Property')||!is_dir($xml)",'cbpmXmlRoot');
 text=single(text,"$dir=$root.'/'.$folder;", "foreach(cbpmXmlCategoryDirs($root,$folder) as $dir){",'cbpmXmlDiscoverSources');
 if(!text.includes('function cbpmXmlCategoryDir('))text=single(text,'function cbpmXmlDiscoverSources(string $siteRoot): array {',folderHelper+'\nfunction cbpmXmlDiscoverSources(string $siteRoot): array {','cbpmXmlDiscoverSources');
 text=single(text,"if(isset($seen[$code]))throw new RuntimeException('Kollisjon mellom XML-filnavn i '.$folder.'/');", "if(isset($seen[$code]))throw new RuntimeException('Kollisjon mellom XML-filnavn i '.$folder.'/');",'cbpmXmlDiscoverSources');
 if(!text.includes('    return $sources;'))throw Error('Ukjent PHP-runtime: kildelisten mangler');
 text=single(text,"$seen[$code]=true;","$seen[$code]=true;",'cbpmXmlDiscoverSources');
 const closing="    }\n    return $sources;";
 if(!text.includes(closing))throw Error('Ukjent PHP-runtime: cbpmXmlDiscoverSources avslutning');
 text=text.replace(closing,"    }\n    }\n    return $sources;");
 const oldPath="foreach(scandir($root.'/'.$folder)?:[] as $filename){";
 text=single(text,oldPath,"foreach(cbpmXmlCategoryDirs($root,$folder) as $dir){\n    foreach(scandir($dir)?:[] as $filename){",'cbpmXmlPathForCode');
 text=single(text,"return $root.'/'.$folder.'/'.$filename;", "return $dir.'/'.$filename;",'cbpmXmlPathForCode');
 text=single(text,"    return $root.'/'.$folder.'/'.$m[1].'.xml';", "    }\n    return $root.'/'.$folder.'/'.$m[1].'.xml';",'cbpmXmlPathForCode');
 return text.replace('<?php','<?php\n// WSET-import-architecture-v1.0.84');
}
export function patchPropertyImagePHP(source){
 let text=String(source);
 const old="$base=dirname($siteRoot).'/storage/imports/Existing/images';";
 if(!text.includes(old)&&text.includes('storage/imports/Property/Existing/images'))return text;
 text=single(text,old,`$base=dirname($siteRoot).'/storage/imports/Property/Existing/images';`,'api/property/image.php');
 text=single(text,"['storage','storage/imports','storage/imports/Existing','storage/imports/Existing/images']", "['storage','storage/imports','storage/imports/Property','storage/imports/Property/Existing','storage/imports/Property/Existing/images']",'api/property/image.php');
 return text;
}
export function patchPropertyCataloguePHP(source){
 let text=String(source);
 if(!text.includes('function cbpmWsetReadMarkings')||text.includes('WSET-import-markings-v1.0.84'))return text;
 text=single(text,"$dir=$root.'/'.$folder;$file=$dir.'/wset-listing-status.json';",
    "foreach(cbpmXmlCategoryDirs($root,$folder) as $dir){$file=$dir.'/wset-listing-status.json';",'property markings');
 const closing="        }\n    }\n    return $result;";
 if(!text.includes(closing))throw Error('Ukjent PHP-runtime: slutten av eiendomsmerkingen.');
 text=text.replace(closing,"        }\n      }\n    }\n    return $result;");
 return text.replace('function cbpmWsetReadMarkings(', '/* WSET-import-markings-v1.0.84 */\nfunction cbpmWsetReadMarkings(');
}
export function preparePrivateImportArchive(privateFiles){
 const next=normalizeImportDirectories(privateFiles);
 const reader='app/properties/cbpm-xml-folders.php';
 if(next.has(reader))next.set(reader,Buffer.from(patchPropertyPrivatePHP(next.get(reader).toString('utf8'))));
 return next;
}
/** Keep the empty Furniture directory in a website release, but never package
 * separately published package data, images or fragments. New projects have no
 * packages and MUST still pass ZIP and Publish validation. */
export function stripFurnitureWebsiteData(privateFiles){
 const next=new Map(privateFiles);
 const furniture='storage/imports/Interior/Furniture/';
 for(const name of next.keys())if(name.startsWith(furniture)&&name!==furniture)next.delete(name);
 next.set(furniture,Buffer.alloc(0));
 return next;
}
export function preparePublicImportRuntime(publicFiles,{propertyRuntime=null}={}){
 const next=new Map(publicFiles);
 if(isNativePropertyRuntime(next,{propertyRuntime}))return next;
 if(propertyRuntime)throw Error('Ufullstendig eller blandet signert native eiendomsruntime.');
 for(const [file,fn] of [['api/property/image.php',patchPropertyImagePHP],['api/property/json-catalogue.php',patchPropertyCataloguePHP]]){
  if(next.has(file))next.set(file,Buffer.from(fn(next.get(file).toString('utf8'))));
 }
 return next;
}

/** Website releases never include a separately managed rental catalogue. */
export function stripRentalWebsiteData(privateFiles){
 const next=new Map(privateFiles);
 for(const name of next.keys())if(name.startsWith(RENTALS_ROOT)&&!RENTAL_IMPORT_DIRS.includes(name))next.delete(name);
 for(const dir of RENTAL_IMPORT_DIRS)next.set(dir,Buffer.alloc(0));
 return next;
}

/** Website ZIPs install runtime and empty directories, never real estate inventory.
 * Separate property operations are the only supported path to live listings. */
export function stripPropertyWebsiteData(privateFiles){
 const next=new Map(privateFiles),roots=['New','Existing'].map(categoryRoot),allowed=new Set([...roots,categoryRoot('Existing')+'images/']);
 for(const name of next.keys())if((roots.some(root=>name.startsWith(root))&&!allowed.has(name))||name==='app/properties/property-developments.json'||(name.startsWith('storage/property/')&&!name.endsWith('/')))next.delete(name);
 for(const name of allowed)next.set(name,Buffer.alloc(0));
 return next;
}
export function assertNoPropertyWebsiteData(privateFiles){
 const expected=stripPropertyWebsiteData(privateFiles);for(const [name,bytes] of privateFiles)if(!expected.has(name)||(!expected.get(name).equals(bytes)))throw Error('Nettsidepakken inneholder separat eiendomsdata: '+name);
 return true;
}

// Frozen legacy profiles: keep pre-v369 unsigned installations and historical backups readable.
// Do not add hashes for new MAL releases; use the verified signed archive profile.
// Website archives never own Property Service itself.
const nativePropertyHashes={
  "api/property/catalogue.php": "8bb77f26863bf0be90cc9121b7396334d50a99781fd33297553c07def10232a6",
  "api/property/json-catalogue.php": "3fe271746b322977b10340f3e32468a1293693793fcbddc74979e5bf48f74a76",
  "api/property/listing.php": "a002713186e094e10fecc775d3c54c2e88c9c5f329747b0e127803bd3e8c90d1",
  "api/property/image.php": "83d4586958c25f1170ed4acde70864dc2fe1f81b1bf5567ef6efeb1437b52ab1",
  "api/property/media-url.php": "7cb887583d154891a09ac980f3839f6e6e989e48035838b530e4b8abdc189176",
  "api/property/homepage.php": "963ddc92791bbfeb0985549e094737a1570422d4495179be7ac388ad3edd2589",
  "api/property/property-developments.php": "43810c8feb4150b80c407b71d7a3ec1cfdcbe3660c0576d97039da00b9653bec",
  "api/property/property-map-data.php": "8edb0ab9b87006f4a685e7329b002c0597a8932a59398fb1459cb6b01e925715",
  "api/property/property-ui-locales.php": "ee799983ed36d4118d36c49060d39b8169464d62ac2f7db2813c4067f271a65a",
  "api/property/cbpm-admin.php": "e9f6b25b3fe62030f1a8b375ec911631b9cd0f678906d9f3357e8c4e2590f902"
};
const nativePrivateHash='162359c6e24ea2719c96bd4a9c9fe9c4109f3e2c8df1fc8ab1c22f8d75cc9b9c';
const hashNative=b=>createHash('sha256').update(b).digest('hex');
// MAL-12's own organizePublicExport rewrites the agent portrait regex from
// /assets/ to /assets/images/ in listing.php. Pin the exact reviewed output,
// not arbitrary normalized or modified PHP. The original staging hash is
// still accepted by the shared validator for callers before organization.
const nativeOrganizedHashes={
 'api/property/listing.php':'9d32c960bfcc018cff81d0718bd1d19f7f586b6ce9008d1eec1d2a77d2df004c'
};
// Exact output of WSET's own reviewed estate analytics, conversion, assistant
// marker and central-consent transforms, for the two approved MAL layouts.
// No arbitrary PHP normalization or manifest-supplied hash is trusted.
const nativeHostListingHashes=new Set([
 // Source layout: estate / central / AI / AI+central / conversion / ...
 '2f4c305b8042ca49afbb81bf8bff926359338754984c4b96f95e66fa2e4025b0',
 '8f9c26aeb74814ff833cbb49665dc397a227f0f835b587493b0b86b7b3d725d0',
 '03e8668ee5d3e88aac2eb6e7011f8de45695d4daa7226893fceace0d8b804cc2',
 '011d69b6fed1da9679d6c894d874daa6a562bd5b9b425d77a07623851f25f943',
 '608f733fcbb327696d58012919bb6f0c5c8575e02ce18f42da8477799d6ca205',
 '27fe67ff029ee9913a5077d60cdc9f74aa5604c8f898c4f8fd1065a55e503c0a',
 '372ebee089edfbb41a49b4d422b199e16458c93ff8a9c114a3f7fa7946072593',
 'f063b95fdfb15bc4d792a22f0b5360f71f8c90189e90532fd5b1ab80c8558787',
 // Organized export layout, same combinations.
 'ef682342f22d6cb2b8b89c2d36190d6f2be8185ea763ae7a0ad198d4d63da18d',
 '8b6533885eaf3adb23d1a3f958f4596fd62203ce6edcd9399c5b5d5dc06c0d34',
 '3ded0e478b78e156c7061ae8f207ca63499a4d390327c9b0c0f6a58dd0ce5d64',
 '522dd81aa7ace3356e736bb6df1a2c61fb23b9112224ee8157185ee8dc8ab10e',
 '977e8c8460402907af80559ea3b18ba23c49a212a96781ea24a83162946438b1',
 'c89270e0bb6916a63665d1980791ca0a58c5f2630ce73461d462eee08edde059',
 '8f0654eee73cbdbd620ba0d4ae658c643ddc6fa99af253a269360f34bdcd74f2',
 'b20ee8bf5b28b4cb2f04de89575ac1b9f6302660533d1f9742db1cf982d85b58'
]);
// WP02: accept complete reviewed runtime profiles, never a mixture of releases.
const nativeProfiles=[{pub:nativePropertyHashes,private:nativePrivateHash,organized:nativeOrganizedHashes,host:nativeHostListingHashes},
 {pub:{
  "api/property/catalogue.php": "8bb77f26863bf0be90cc9121b7396334d50a99781fd33297553c07def10232a6",
  "api/property/json-catalogue.php": "a9daf279729af1201af4b0eccf0c284c781e31811a5ee710f4dfc2f216b96082",
  "api/property/listing.php": "b2dcc2046e242ec9af83f90fa1eb8961db5bc52c60f040590c563b7da1c2d4b1",
  "api/property/image.php": "83d4586958c25f1170ed4acde70864dc2fe1f81b1bf5567ef6efeb1437b52ab1",
  "api/property/media-url.php": "7cb887583d154891a09ac980f3839f6e6e989e48035838b530e4b8abdc189176",
  "api/property/homepage.php": "cff78031d08ca6420f3ca41a5cb3a72901015872cd8d1123308041e91b6f7d24",
  "api/property/property-developments.php": "dcd959fb28c994f4592d42fce2a6ceba3a662b1d95cffa34bcb7d00b374aa477",
  "api/property/property-map-data.php": "8edb0ab9b87006f4a685e7329b002c0597a8932a59398fb1459cb6b01e925715",
  "api/property/property-ui-locales.php": "ee799983ed36d4118d36c49060d39b8169464d62ac2f7db2813c4067f271a65a",
  "api/property/cbpm-admin.php": "e9f6b25b3fe62030f1a8b375ec911631b9cd0f678906d9f3357e8c4e2590f902"
},private:"ebf45b2f57f1d2041ed04d7757e9fa4662a8df851315894457fc3f539236396d",organized:{"api/property/listing.php": "5331e3bda6ab33d5270e691671c91d3ae2c847259957d6bcc1350d8e3ebe57d7"},host:new Set([
  "a35635000799ab50497993e5b5c336deb56ded42c681100aba1cf2533bf4638f",
  "ccd1834b1172224d7dd5789c7370ec66b10a72c60ed0a3e24411eb5da938a623",
  "e9fd280c4a13dcea9f497d627b1297f470a39f7bf42194b659cbc90766616740",
  "1d63b93204cf1abc7923e09584202c57d33270bf6d6e82bdde43a70c602ceef0",
  "19baafb845a90ae38e61bc0f60c00133521de28789b429bd6e563b0255a5ede9",
  "417f0f3cb0aff10d74c75a63570be21a7a2fa2ea54751afdcc5ae8e6b6b2a767",
  "ac99f05fca2b62dcf8f03156a9ac07064cc4fa1cc1512f27ac2f8287f47d4d82",
  "73c7837323d56a9144d14e77fa42c4f29f78322579825a7d1d5129c0901dedce",
  "1d80f5c2d9cd503eb373cc7e8abbaf3fcb64eb2b6ed3a785938b290d2daf55c1",
  "afb44b63e93df46ea1c4563a7bc79153a2c5fd8247a7008d573588166ec5798b",
  "356de0a55496dd13d3044d63ceaeb8051ccd9e43092c5c02661539208b25de85",
  "fea0da0ed4d5897b58c9ce9ee49a01210d19d3ba173d5bdfb9d9c350a69da828",
  "76ec7e47fc13de85862945852cf1c6e44a452acf0f0eb081813318ab1eb47451",
  "44cd5e39c1c4efb5eb6be6eaa95da3b6bd069728359748a6eead8f747e6a5c6d",
  "98cb5314c7dd13b271ed05a709691acdd4c48b435e59248240cb2bd47c9c0c57",
  "7c1e68cda1e4c1690a0bed15356ce782946db2fc36d0d516a9cd7b69cb30d28f"
])},
 // MAL-12 v1.0.102–103: revised localization/catalogue, unchanged listing runtime.
 {pub:{
  "api/property/catalogue.php": "8bb77f26863bf0be90cc9121b7396334d50a99781fd33297553c07def10232a6",
  "api/property/json-catalogue.php": "865f404d70cdd7c59eee932f88412b94e74ea35c34d1138beeab9be429c76c7f",
  "api/property/listing.php": "b2dcc2046e242ec9af83f90fa1eb8961db5bc52c60f040590c563b7da1c2d4b1",
  "api/property/image.php": "83d4586958c25f1170ed4acde70864dc2fe1f81b1bf5567ef6efeb1437b52ab1",
  "api/property/media-url.php": "7cb887583d154891a09ac980f3839f6e6e989e48035838b530e4b8abdc189176",
  "api/property/homepage.php": "cff78031d08ca6420f3ca41a5cb3a72901015872cd8d1123308041e91b6f7d24",
  "api/property/property-developments.php": "dcd959fb28c994f4592d42fce2a6ceba3a662b1d95cffa34bcb7d00b374aa477",
  "api/property/property-map-data.php": "8edb0ab9b87006f4a685e7329b002c0597a8932a59398fb1459cb6b01e925715",
  "api/property/property-ui-locales.php": "ee799983ed36d4118d36c49060d39b8169464d62ac2f7db2813c4067f271a65a",
  "api/property/cbpm-admin.php": "e9f6b25b3fe62030f1a8b375ec911631b9cd0f678906d9f3357e8c4e2590f902"
},private:"84dc4dae0aed787168c7c601d2f539a9465cd1db71734b47b06dc0e9405aeff3",organized:{"api/property/listing.php": "5331e3bda6ab33d5270e691671c91d3ae2c847259957d6bcc1350d8e3ebe57d7"},host:new Set([
  "a35635000799ab50497993e5b5c336deb56ded42c681100aba1cf2533bf4638f",
  "ccd1834b1172224d7dd5789c7370ec66b10a72c60ed0a3e24411eb5da938a623",
  "e9fd280c4a13dcea9f497d627b1297f470a39f7bf42194b659cbc90766616740",
  "1d63b93204cf1abc7923e09584202c57d33270bf6d6e82bdde43a70c602ceef0",
  "19baafb845a90ae38e61bc0f60c00133521de28789b429bd6e563b0255a5ede9",
  "417f0f3cb0aff10d74c75a63570be21a7a2fa2ea54751afdcc5ae8e6b6b2a767",
  "ac99f05fca2b62dcf8f03156a9ac07064cc4fa1cc1512f27ac2f8287f47d4d82",
  "73c7837323d56a9144d14e77fa42c4f29f78322579825a7d1d5129c0901dedce",
  "1d80f5c2d9cd503eb373cc7e8abbaf3fcb64eb2b6ed3a785938b290d2daf55c1",
  "afb44b63e93df46ea1c4563a7bc79153a2c5fd8247a7008d573588166ec5798b",
  "356de0a55496dd13d3044d63ceaeb8051ccd9e43092c5c02661539208b25de85",
  "fea0da0ed4d5897b58c9ce9ee49a01210d19d3ba173d5bdfb9d9c350a69da828",
  "76ec7e47fc13de85862945852cf1c6e44a452acf0f0eb081813318ab1eb47451",
  "44cd5e39c1c4efb5eb6be6eaa95da3b6bd069728359748a6eead8f747e6a5c6d",
  "98cb5314c7dd13b271ed05a709691acdd4c48b435e59248240cb2bd47c9c0c57",
  "7c1e68cda1e4c1690a0bed15356ce782946db2fc36d0d516a9cd7b69cb30d28f"
])},
 // MAL-12 v1.0.104: restored floor plans, agent selection and layouts.
 {pub:{
  "api/property/catalogue.php": "8bb77f26863bf0be90cc9121b7396334d50a99781fd33297553c07def10232a6",
  "api/property/json-catalogue.php": "865f404d70cdd7c59eee932f88412b94e74ea35c34d1138beeab9be429c76c7f",
  "api/property/listing.php": "c7c4aa446d6cc0d3efabbfa60972c57c73c3c270596c7a0df21ffc69e6777211",
  "api/property/image.php": "83d4586958c25f1170ed4acde70864dc2fe1f81b1bf5567ef6efeb1437b52ab1",
  "api/property/media-url.php": "7cb887583d154891a09ac980f3839f6e6e989e48035838b530e4b8abdc189176",
  "api/property/homepage.php": "cff78031d08ca6420f3ca41a5cb3a72901015872cd8d1123308041e91b6f7d24",
  "api/property/property-developments.php": "d3888b7f107a61483370dacd8a0872b3200f1ea7d6f0603523dbbe87627f1a8a",
  "api/property/property-map-data.php": "8edb0ab9b87006f4a685e7329b002c0597a8932a59398fb1459cb6b01e925715",
  "api/property/property-ui-locales.php": "ee799983ed36d4118d36c49060d39b8169464d62ac2f7db2813c4067f271a65a",
  "api/property/cbpm-admin.php": "e9f6b25b3fe62030f1a8b375ec911631b9cd0f678906d9f3357e8c4e2590f902"
},private:"84dc4dae0aed787168c7c601d2f539a9465cd1db71734b47b06dc0e9405aeff3",organized:{"api/property/listing.php": "86bbbe66758fbfe0abe4120b081d1af0587251b52df23d0982a7e3476ee00d46"},host:new Set([
  "2378fc6f9ce841e3a3d1228dbbf480988a7298e439434f389d2894f48d5fc7bb",
  "3ef21b088ea492ce90f0928ac4322547dd2e1d31f8e0ff964997cf8eb0c04a4d",
  "a32c937efc30c5446b0eba01132bbd6804e963eae8183808999811f76953a573",
  "80b5ebdcf49477fe934f54846582d074cdf31f141e12a43f5740dfe73d0c1ee9",
  "fd20ba225df80a98459c6853cd13aab30c7f5e9611928ddec17d40cc5689e306",
  "b40d644d1644feae2f0c02159dcffefb61530642b308200580e5a9ee4660ebb2",
  "4e0aa70971c58eea8eb7415b79cdc9a646c8b0ffc3660c3a6ed4f0615840d9af",
  "16fb93daa225b519e823813bdaeecbe4dab30addec56e7c583b6b77991e6e442",
  "c1a83a73bc4ce8b9493b81ed0e0ec0f5c01dafd53f2139d944e235b1b8c8054f",
  "12306ef07d2877693a03d8c8a25f83d2c71d885ecaa417b58b3118f20bb1ee24",
  "37ab02fe95d599e6c8e1b422fdd5333499b9186af2364f55c30ddd1b9b576ba7",
  "8df79318067a87226d68e7d3b1181e5bc8c10d060a640e2ea9f571b418bef7ec",
  "f7c7676c25db4b81648a4039527297cda54d5f995e5c9f0c56613428129d0c90",
  "a6b57a6cdfc611cb8bf08deb8750b15d95ce794a4a6ef8ac0eaeccaab7ef520e",
  "7d552b1c01a75eb24c635ff5a81621ad1bf628bd112814773d7638ae00223385",
  "783e41dc493f66ab47cc1886d7fdf730f4cd3c0fdd19afff07d8f34f2a4d654f"
])},
 // MAL-12 v1.0.105: complete property highlights.
 {pub:{
  "api/property/catalogue.php": "8bb77f26863bf0be90cc9121b7396334d50a99781fd33297553c07def10232a6",
  "api/property/json-catalogue.php": "865f404d70cdd7c59eee932f88412b94e74ea35c34d1138beeab9be429c76c7f",
  "api/property/listing.php": "9d5f169a956ff3e40845a91d7cb96e9ec70a1bcfb4e84e8efc1ef4abeec6ff2e",
  "api/property/image.php": "83d4586958c25f1170ed4acde70864dc2fe1f81b1bf5567ef6efeb1437b52ab1",
  "api/property/media-url.php": "7cb887583d154891a09ac980f3839f6e6e989e48035838b530e4b8abdc189176",
  "api/property/homepage.php": "cff78031d08ca6420f3ca41a5cb3a72901015872cd8d1123308041e91b6f7d24",
  "api/property/property-developments.php": "d3888b7f107a61483370dacd8a0872b3200f1ea7d6f0603523dbbe87627f1a8a",
  "api/property/property-map-data.php": "8edb0ab9b87006f4a685e7329b002c0597a8932a59398fb1459cb6b01e925715",
  "api/property/property-ui-locales.php": "ee799983ed36d4118d36c49060d39b8169464d62ac2f7db2813c4067f271a65a",
  "api/property/cbpm-admin.php": "e9f6b25b3fe62030f1a8b375ec911631b9cd0f678906d9f3357e8c4e2590f902"
},private:"84dc4dae0aed787168c7c601d2f539a9465cd1db71734b47b06dc0e9405aeff3",organized:{"api/property/listing.php": "503ba74eb25a20d111f0b241d9a54a7ef6ed3f7a7df72cabb755a791e2da7ee3"},host:new Set([
  "806cbfcac1d3c613e1949e9fb0e74767f99616c0c3f608ada6e329ea6b988673",
  "e204d5226e6c1149adf43144f7d41feb55a6f092356354580b7ff80fc6adfe92",
  "8cc8bdfa3e216768eeff6bc2da67e7b8da31157aad7e4ca9e9662d2010956c4c",
  "e5f956754eb9e9b440563010aa8b4ed383350badea32dee5939cee1b8b6d7c24",
  "c0f8d98187fd8467bf19ff9cca4c0c81cea0568acc9f581c927daba3f40829a0",
  "6c6adc9a0c30f83521a352e6f6234a475825b1c2e741b171e281bfcc605f7362",
  "342c01422bb95ce7f9b60f804eb0cde08661ea54ec5a1bed4f931dafc6ad9f82",
  "599e934f979114907c6d71ae6ac1369ca56ae5e737ccf76693a72719d44f8915",
  "70573a29d451887e1c0e798d71f12ccb6326274196b5ea724360d5c779f2143f",
  "9f544521a1c0975fe027e0900c2c0b9dbe6fd8ae77428a842057c65e10db657f",
  "ba98864861511f3d47f9e6fc6e248418aa1bfedfd10b62961d751ee7dc52f1ed",
  "ccd4c1507f812431099e9c20d44e6025db51508323926ad9c1d8469982b0b19e",
  "7e0971988d79d8dc87fb5f450de731f83957d62a9d13c3ef35082ff489aa17eb",
  "720c2db79a13c96574f090010b6ffd6b3b6793574f38b929f04ea10b03bd27b4",
  "b4a584729f9eeac02b5323e46ebabb61338bce09d0976352ce0e84978bf36cba",
  "d3958711c5b14b694ca0f098e55661eac5df32b7cafd610ded3d7059347139cf"
])},
/* MAL-12 v1.0.106: ordered broker contact runtime. */
{
 "pub": {
  "api/property/catalogue.php": "8bb77f26863bf0be90cc9121b7396334d50a99781fd33297553c07def10232a6",
  "api/property/json-catalogue.php": "865f404d70cdd7c59eee932f88412b94e74ea35c34d1138beeab9be429c76c7f",
  "api/property/listing.php": "0c4dd9847afc2bca1ce2654bd11377cc08fa1ee29cb579d159887615f8186ab8",
  "api/property/image.php": "83d4586958c25f1170ed4acde70864dc2fe1f81b1bf5567ef6efeb1437b52ab1",
  "api/property/media-url.php": "7cb887583d154891a09ac980f3839f6e6e989e48035838b530e4b8abdc189176",
  "api/property/homepage.php": "cff78031d08ca6420f3ca41a5cb3a72901015872cd8d1123308041e91b6f7d24",
  "api/property/property-developments.php": "d3888b7f107a61483370dacd8a0872b3200f1ea7d6f0603523dbbe87627f1a8a",
  "api/property/property-map-data.php": "8edb0ab9b87006f4a685e7329b002c0597a8932a59398fb1459cb6b01e925715",
  "api/property/property-ui-locales.php": "ee799983ed36d4118d36c49060d39b8169464d62ac2f7db2813c4067f271a65a",
  "api/property/cbpm-admin.php": "e9f6b25b3fe62030f1a8b375ec911631b9cd0f678906d9f3357e8c4e2590f902"
 },
 "private": "84dc4dae0aed787168c7c601d2f539a9465cd1db71734b47b06dc0e9405aeff3",
 "organized": {
  "api/property/listing.php": "3c393bab2eb472b283e73269183172635dea99f6234492b9f2ad97c8c9f7e74e"
 }
, "host":new Set([
 "f00e69d59ed71cff430f8b01e12e0761931124fbffad8d06c4d817dbae508ce3",
 "3ab84a8d8b324fd5786a726831e2a40d9f8c1d70d7185be41f2ba5e4cbee71b7",
 "dd20e5cf7df32abfbdb5b673708adb6a64de1ee501776b54bcb51a8b2fc2cad1",
 "b1a1f96c9968c865107487e6eb2c5675be87ba3197e668a452b7f9396c5a67a9",
 "d5681c76af23c4f63d8f26c58711887141ffba59329c443370d960df148d7f76",
 "5a41d2969a7bcdd102576978a951210706b4587de5480d9f2c747e609db41936",
 "0436d4a1454993a301d161b653f2b56d745f7391a63829de722853cd9cd86b62",
 "ee42c91810bcd30003c618ef3265c944183bbb074cc4189a57d50d1104bc07ad",
 "b6a974243cb9f6674aeb814851b7c7ff68b6a2c0453a756ac21e10234660a5f1",
 "99c09ec831d8fd3e692825512d395f9ace9c258f780fa1b929ce44384b655856",
 "78a165bdf5437b5b60a30d002e250be43932ec52932fff21ac7eafaee0cb502b",
 "f5e622a208de6c0d798aca453e0442297e0045017f64daee1a025432a72ff2e7",
 "a9db4989c11091a9a6de2e82ba59a00fb04e268e98f924c56997e29919d7020d",
 "eba5485c6c0705a5bb539136757ab430335ccc494f99a5e021da70b2021e8721",
 "3419062d7693c23786c0f2f1e6fbbc8a2c9cbcb05a6a91a0eb748f3a94fd38cf",
 "8721b63ce267946db4b171461a86d6d4fb7f6390684db7825052eccc662504e0"
])},
/* MAL-12 v1.0.110: independent property detail columns. */
{
 "pub": {
  "api/property/catalogue.php": "8bb77f26863bf0be90cc9121b7396334d50a99781fd33297553c07def10232a6",
  "api/property/json-catalogue.php": "865f404d70cdd7c59eee932f88412b94e74ea35c34d1138beeab9be429c76c7f",
  "api/property/listing.php": "f1ed6f9bd4c51a027d11f0e46ce97798906b1a4221099c5f55c39e6d844abc1b",
  "api/property/image.php": "83d4586958c25f1170ed4acde70864dc2fe1f81b1bf5567ef6efeb1437b52ab1",
  "api/property/media-url.php": "7cb887583d154891a09ac980f3839f6e6e989e48035838b530e4b8abdc189176",
  "api/property/homepage.php": "cff78031d08ca6420f3ca41a5cb3a72901015872cd8d1123308041e91b6f7d24",
  "api/property/property-developments.php": "d3888b7f107a61483370dacd8a0872b3200f1ea7d6f0603523dbbe87627f1a8a",
  "api/property/property-map-data.php": "8edb0ab9b87006f4a685e7329b002c0597a8932a59398fb1459cb6b01e925715",
  "api/property/property-ui-locales.php": "ee799983ed36d4118d36c49060d39b8169464d62ac2f7db2813c4067f271a65a",
  "api/property/cbpm-admin.php": "e9f6b25b3fe62030f1a8b375ec911631b9cd0f678906d9f3357e8c4e2590f902"
 },
 "private": "84dc4dae0aed787168c7c601d2f539a9465cd1db71734b47b06dc0e9405aeff3",
 "organized": {
  "api/property/listing.php": "175fc63a957f1351adbb0070a4dcd0cc0a48d354f9a52cb762a42c004b77f9ad"
 },
 "host":new Set([
 "62cd699b66b2c043fb116ce299b99e41329b83e56d413d007165f1703d8ae521",
 "b2f582dea90f468e84811b691b1af18ab31dfc1c645016c5cef26861a87355da",
 "e487e09e8b89d5ef9e43c3014ff7094eeee9b09df70819cb749a19b1d94b2413",
 "42cb91809b878e462a771189ed0f30e20ecf0d1e6fb8e9772de8bd8f466e537e",
 "164c6564b36d425c0d83db51eb4366b6875f196935714912569142b24cb2f33d",
 "e36475aba5531d7189922ccc1331b892987d0366550fe75f810dd5ff310d3997",
 "9b003e36d49b06bd7329b0fa22b30fa8f8295c80ae357fa48bac8358a6795824",
 "5258f45fe782d13ece59fd997f742132670749c8d84e3de06e86bd36231138f3",
 "4571cf99bf23047cd1c46480e8c31c8938a419508f016e9d3e073577e2591baa",
 "1e0bf66d87f69367d0f9a746dc094824aa7589e0c5c72a553e92e5df78ebb475",
 "bb7e131720263066aa91cad588f7e0107074414f1e042437786851669c7a7248",
 "9b9d71e6dda4c0671c67ce2ff960104efc0ccbc0c4dfb4a18f7cae7169c312e1",
 "9f881064609e25fdfdc675ffe91284108e9160dbf35a4e012c4fdbd5b68f6ff5",
 "14f1963b68c83152b0f66a77a7775e5e01cde0560ba6290e0da0be20a4726704",
 "8b5d70567828e9d1609bff9ce23b35a2125d4164290bdca897194237ae5a2908",
 "6af3854d2513c33402edd69593b588714ac3ec7dc8670873e7aba2cd2cd35e9c"
])
}];
function nativePublicIssues(pub,{allowHostTransforms=true}={},profile){return Object.entries(profile.pub).flatMap(([name,hash])=>{
 if(!pub.has(name))return ['mangler '+name];
 const actual=hashNative(pub.get(name));
 return actual===hash||actual===profile.organized[name]||(allowHostTransforms&&name==='api/property/listing.php'&&profile.host.has(actual))?[]:['kontrollsum avviker: '+name+' (SHA-256 '+actual+')'];
});}
function nativeProfileResult(pub,options={}){if(options.propertyRuntime)return signedRuntimeResult(pub,options);return nativeProfiles.map(profile=>({profile,issues:nativePublicIssues(pub,options,profile)})).sort((a,b)=>a.issues.length-b.issues.length)[0];}
export function isNativePropertyRuntime(pub,options){return nativeProfileResult(pub,options).issues.length===0;}
export function assertPropertyPublicationRuntime(pub,priv,options={}){
 assertPropertyGateway(pub);
 for(const name of priv.keys())if(/^(?:app|storage)\/property-service(?:\/|$)/i.test(name))throw Error('Nettsidearkivet kan ikke erstatte Property Service.');
 const retired=pub.get('api/property/cbpm-admin.php');
 if(options.propertyRuntime||retired?.toString('utf8').includes('LEGACY_PROPERTY_ADMIN_RETIRED')){
  const {issues,profile}=nativeProfileResult(pub,options),localization='app/properties/property-localization.php';
  for(const name of ['app/properties/cbpm-repository.php','app/properties/cbpm-cron.php'])if(priv.has(name))issues.push('gammel XML-runtime: '+name);
  if(!priv.has(localization))issues.push('mangler '+localization);
  else if(hashNative(priv.get(localization))!==profile.private)issues.push('kontrollsum avviker: '+localization);
  if(issues.length)throw Error('Ufullstendig eller blandet native eiendomsruntime. '+issues.join('; ')+'.'+(options.propertyRuntime?'':' Kontroller at riktig malpakke finnes i malmappen eller synkroniser signert malpakke.'));
  assertPropertyGateway(pub,{required:options.requireGateway===true});
  return 'native';
 }
 if(options.requireNativeProperty===true||pub.has('api/property-v2/index.php'))throw Error('Gammel eiendomsruntime kan ikke publiseres i native prosjekt. Bruk godkjent native mal.');
 if(!priv.has('app/properties/cbpm-repository.php'))throw Error('Privat arkiv mangler eiendomsruntime.');return 'legacy';
}
