/** WSET v1.0.84 – single publication path contract.
 * These are DEPLOYMENT paths, not the local project/property-feeds source folders.
 */
export const IMPORTS_ROOT='storage/imports/';
export const PROPERTY_ROOT=IMPORTS_ROOT+'Property/';
export const INTERIOR_ROOT=IMPORTS_ROOT+'Interior/';
export const FURNITURE_ROOT=INTERIOR_ROOT+'Furniture/';
export const RENTALS_ROOT=PROPERTY_ROOT+'Rentals/';
export const RENTAL_IMPORT_DIRS=Object.freeze([RENTALS_ROOT,...['images','documents','floorplans','videos'].map(name=>RENTALS_ROOT+name+'/')]);
export const categoryRoot=category=>{
 if(!['New','Existing'].includes(category))throw Error('Ugyldig boligkategori.');
 return PROPERTY_ROOT+category+'/';
};
/** WSET is the single owner of the deployment layout. Template-specific path
 * conversion happens during build, before reaching this final ZIP contract.
 * A fresh website archive contains directory scaffolding only; imported XML
 * feeds, personal listings and furniture package data are published separately.
 */
export const WEBSITE_PRIVATE_IMPORT_DIRS=Object.freeze([
 IMPORTS_ROOT,PROPERTY_ROOT,categoryRoot('New'),categoryRoot('Existing'),
 categoryRoot('Existing')+'images/',INTERIOR_ROOT,FURNITURE_ROOT,...RENTAL_IMPORT_DIRS
]);
export function assertWebsiteImportLayout(privateFiles){
 const entries=privateFiles instanceof Map?privateFiles:new Map(privateFiles);
 // Archives generated before v1.0.135 remain valid; new exports always
 // include all rental directories. Partial scaffolds are never accepted.
 const hasRentals=[...entries.keys()].some(name=>name.startsWith(RENTALS_ROOT));
 for(const dir of WEBSITE_PRIVATE_IMPORT_DIRS){
  if(!hasRentals&&RENTAL_IMPORT_DIRS.includes(dir))continue;
  if(!entries.has(dir))throw Error('Privat arkiv mangler: '+dir);
  if(entries.get(dir)?.length)throw Error('Ugyldig katalogoppføring i privat arkiv: '+dir);
 }
 for(const [name] of entries){
  if(!name.startsWith(IMPORTS_ROOT))continue;
  if(['New','Existing','Furniture'].some(part=>name.startsWith(IMPORTS_ROOT+part+'/')))
   throw Error('Utdatert importbane i privat arkiv: '+name);
  if(name.startsWith(RENTALS_ROOT)&&!RENTAL_IMPORT_DIRS.includes(name))
   throw Error('Utleiedata skal publiseres separat fra nettsideeksporten: '+name);
  if(name.startsWith(FURNITURE_ROOT)&&name!==FURNITURE_ROOT)
   throw Error('Møbeldata skal publiseres separat fra nettsideeksporten: '+name);
 }
 return true;
}
export const TEMPLATE_FLAT_FURNITURE_ROOT=IMPORTS_ROOT+'Furniture/';
export const templateFlatCategoryRoot=category=>IMPORTS_ROOT+category+'/';
/** Some bundled template build engines emit flat category paths. Translate
 * ONLY their transient build output to the current deployment contract.
 * This does not load, migrate or preserve any old user projects. */
export function normalizeImportDirectories(priv){
 const next=new Map();
 for(const [name,bytes] of priv){
  let dest=name;
  for(const category of ['New','Existing']){
   const prefix=templateFlatCategoryRoot(category);
   if(dest.startsWith(prefix)){dest=categoryRoot(category)+dest.slice(prefix.length);break;}
  }
  if(dest.startsWith(TEMPLATE_FLAT_FURNITURE_ROOT))dest=FURNITURE_ROOT+dest.slice(TEMPLATE_FLAT_FURNITURE_ROOT.length);
  if(next.has(dest))throw Error('Kollisjon i privat importeksport: '+dest);
  next.set(dest,bytes);
 }
 for(const dir of WEBSITE_PRIVATE_IMPORT_DIRS){
  if(!next.has(dir))next.set(dir,Buffer.alloc(0));
 }
 return next;
}

/** Account-relative private targets. A profile is the only client configuration. */
export const DEFAULT_IMPORT_TARGETS=Object.freeze({New:categoryRoot('New').slice(0,-1),Existing:categoryRoot('Existing').slice(0,-1),Images:categoryRoot('Existing')+'images',Furniture:FURNITURE_ROOT.slice(0,-1)});
export const IMPORT_TARGET_FILE='storage/property/import-targets.json';
export function normalizeImportTargets(input={},account=''){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Ugyldige målmapper.');
 const result={};for(const k of Object.keys(DEFAULT_IMPORT_TARGETS)){let v=String(input[k]??DEFAULT_IMPORT_TARGETS[k]).trim().replace(/\/+$/,'');if(v.startsWith('/')&&account&&account!=='/'&&v.startsWith(account.replace(/\/+$/,'')+'/'))v=v.slice(account.replace(/\/+$/,'').length+1);if(!/^storage\/imports\/(?:[A-Za-z0-9][A-Za-z0-9_-]*\/)*[A-Za-z0-9][A-Za-z0-9_-]*$/.test(v)||v.length>240)throw Error('Målmappe må ligge privat under storage/imports/: '+k);if(v===RENTALS_ROOT.slice(0,-1)||v.startsWith(RENTALS_ROOT)||RENTALS_ROOT.startsWith(v+'/'))throw Error('Målmappe overlapper utleieområdet.');result[k]=v;}
 const keys=Object.keys(result);for(const a of keys)for(const b of keys)if(a!==b&&(result[a]===result[b]||result[b].startsWith(result[a]+'/'))&&!(a==='Existing'&&b==='Images'&&result[b]===result[a]+'/images'))throw Error('Målmapper overlapper: '+a+' / '+b);return result;
}
export function importTargetFor(relative,targets=DEFAULT_IMPORT_TARGETS){const parts=relative.split('/'),category=parts.shift();if(!['New','Existing'].includes(category))throw Error('Ugyldig boligkategori.');if(category==='Existing'&&parts[0]==='images'){parts.shift();return [targets.Images,...parts].join('/');}return [targets[category],...parts].join('/');}
export function mapImportPublicationPath(name,targets){for(const [key,original] of [['Images',DEFAULT_IMPORT_TARGETS.Images],['New',DEFAULT_IMPORT_TARGETS.New],['Existing',DEFAULT_IMPORT_TARGETS.Existing],['Furniture',DEFAULT_IMPORT_TARGETS.Furniture]])if(name===original||name.startsWith(original+'/'))return targets[key]+name.slice(original.length);return name;}
