import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {parsePropertyFeed,parseKyeroXML} from '../designer/core/property-xml.mjs';
import {validateSnapshot,saveUrlSource,syncUrlSource,listImportQueue,approveUrlProperty} from './legacy-reference/property-url-feeds.mjs';
const sample=kind=>readFile(new URL(`./fixtures/universal-property-feeds/${kind}.xml`,import.meta.url));
for(const kind of ['kyero-3','redsp-3','redsp-4'])test(`${kind}: complete supplier DEMO and snapshot`,async()=>{const bytes=await sample(kind),v=validateSnapshot(bytes),p=parsePropertyFeed(bytes.toString());assert.equal(p.format,kind);assert.equal(v.format,kind);assert.equal(v.rows.length,p.rows.length);assert.ok(p.rows.length>0);assert.equal(new Set(p.rows.map(r=>r.identity.externalId)).size,p.rows.length);assert.ok(p.rows.every(r=>r.sourceData&&r.descriptions&&r.images.length>0));if(kind==='redsp-4'){const r=p.rows.find(r=>r.identity.externalId==='2852-115-10-115');assert.equal(r.identity.developmentRef,'P01563');assert.equal(r.listing.terraceArea,46);assert.equal(r.listing.usableArea,80);assert.equal(r.listing.communalPool,true);assert.equal(r.listing.privatePool,false);assert.equal(r.listing.postalCode,'03150');assert.ok(r.titles.no);assert.ok(r.images.some(i=>i.tags.includes('floorplan')));}});
const restrictions=(blocked=false)=>`<restrictions>${['mandatory_contract','website','national_portals','international_portals','social_networks','only_intl_clients'].map(k=>`<${k}>${blocked&&k==='website'?1:0}</${k}>`).join('')}</restrictions>`;
const v4=(id,{price=123000,date='2026-12-11 10:00:00',blocked=false,images=0,restr=true}={})=>`<property><id>${id}</id><ref>R-${id}</ref><development_ref>DEV-1</development_ref><date>${date}</date><price>${price}</price><price_to>145000</price_to><currency>EUR</currency><price_freq>sale</price_freq><new_build>1</new_build><type>Villa</type><address><town>Dolores</town><province>Alicante</province></address><surface_area><built_m2>87</built_m2><plot_m2>99</plot_m2></surface_area><desc><no>Test</no></desc><title><no>Bolig</no></title><features><garden>1</garden></features><extra_features><feature>Extra</feature></extra_features><future_field attr="preserve">secret</future_field><media><videos><video><url>https://media.example.org/movie.mp4</url><password>not-public</password></video></videos></media>${restr?restrictions(blocked):''}<images>${Array.from({length:images},(_,i)=>`<image id="${i+1}"><url>https://images.example.org/${i}.jpg</url></image>`).join('')}</images></property>`;
const feed=(...items)=>Buffer.from(`<root><redsp><feed_version>4</feed_version></redsp>${items.join('')}</root>`);
const kyero=(id,price,date)=>Buffer.from(`<root><kyero><feed_version>3</feed_version></kyero><property><id>${id}</id><ref>R-${id}</ref><date>${date}</date><price>${price}</price><currency>EUR</currency><price_freq>sale</price_freq><new_build>1</new_build><type>Villa</type><town>Dolores</town><province>Alicante</province></property></root>`);
const using=async fn=>{const root=await mkdtemp(join(tmpdir(),'wset-universal-'));try{await fn(root);}finally{await rm(root,{recursive:true,force:true});}};
const source=root=>saveUrlSource(root,{name:'Demo',url:'https://feeds.example.org/list.xml',autoPrice:true});
const sync=(root,s,bytes)=>syncUrlSource(root,s.code,{fetcher:async()=>bytes});
const approvedPath=(root,s)=>join(root,'project','property-feeds','New',s.code+'.xml');
test('development identities are source-scoped; variants remain distinct; unknown input retained',()=>{const x=parsePropertyFeed(feed(v4('A'),v4('B')).toString(),{sourceCode:'provider-a'}).rows,y=parsePropertyFeed(feed(v4('A')).toString(),{sourceCode:'provider-b'}).rows;assert.equal(x[0].identity.developmentKey,x[1].identity.developmentKey);assert.notEqual(x[0].identity.externalId,x[1].identity.externalId);assert.notEqual(x[0].identity.developmentKey,y[0].identity.developmentKey);assert.equal(x[0].sourceData.children.find(n=>n.name==='future_field').attrs.attr,'preserve');});
test('approval preserves extended data and exact private XML; blocks restricted or unspecified V4',()=>using(async root=>{const s=await source(root),bytes=feed(v4('A',{images:2}),v4('B',{blocked:true}),v4('C',{restr:false}));await sync(root,s,bytes);const q=await listImportQueue(root);await approveUrlProperty(root,q.rows.find(r=>r.id==='A'));for(const id of ['B','C'])await assert.rejects(approveUrlProperty(root,q.rows.find(r=>r.id===id)),/restriksjoner/);const xml=await readFile(approvedPath(root,s),'utf8'),row=parseKyeroXML(xml)[0];assert.equal(row.identity.developmentRef,'DEV-1');assert.equal(row.listing.priceTo,145000);assert.equal(row.feedFormat,'redsp-4');assert.ok(!xml.includes('future_field')&&!xml.includes('not-public'));assert.ok(xml.includes('movie.mp4'));assert.deepEqual(await readFile(join(root,'project','.secret-property-url-feeds',s.code+'.xml')),bytes);}));
test('format change never overwrites a newer approved price',()=>using(async root=>{const s=await source(root);await sync(root,s,kyero('A',200000,'2026-12-11 10:00:00'));await approveUrlProperty(root,(await listImportQueue(root)).rows[0]);const r=await sync(root,s,feed(v4('A',{price:100000,date:'2026-12-01 10:00:00'})));assert.equal(r.priceChanges,0);assert.equal(parseKyeroXML(await readFile(approvedPath(root,s),'utf8'))[0].listing.price,200000);const r2=await sync(root,s,feed(v4('A',{price:210000,date:'2026-12-12 10:00:00'})));assert.equal(r2.priceChanges,1);assert.equal(parseKyeroXML(await readFile(approvedPath(root,s),'utf8'))[0].listing.price,210000);}));
test('no record or image count truncation in parser',()=>{const many=feed(...Array.from({length:5100},(_,i)=>v4('A'+i)));assert.equal(parsePropertyFeed(many.toString()).rows.length,5100);assert.equal(parsePropertyFeed(feed(v4('B',{images:650})).toString()).rows[0].images.length,650);});

test('v240: extended facts and project reference detected and selectively applied to an approved V4 record',()=>using(async root=>{
 const {acceptUrlChanges}=await import('./legacy-reference/property-url-feeds.mjs');
 const s=await saveUrlSource(root,{name:'Demo',url:'https://feeds.example.org/list.xml',autoPrice:false});
 const make=(ref,area,year)=>v4('A').replace('DEV-1',ref).replace('</surface_area>',`<terrace_m2>${area}</terrace_m2></surface_area><year_build>${year}</year_build>`);
 await sync(root,s,feed(make('DEV-1',20,2025)));await approveUrlProperty(root,(await listImportQueue(root)).rows[0]);
 await sync(root,s,feed(make('DEV-2',45,2026)));const r=(await listImportQueue(root)).rows[0];
 for(const field of ['developmentRef','terraceArea','yearBuild'])assert.ok(r.changes.some(c=>c.field===field),field);
 await acceptUrlChanges(root,r,{});const record=parseKyeroXML(await readFile(approvedPath(root,s),'utf8'))[0];
 assert.equal(record.identity.developmentRef,'DEV-2');assert.equal(record.listing.terraceArea,45);assert.equal(record.listing.yearBuild,2026);
}));

test('RC6E portal and social restrictions alone are not website restrictions',()=>{
 const sp=v4('A').replace('R-A','SP1234').replace('<national_portals>0','<national_portals>1').replace('<social_networks>0','<social_networks>1');
 assert.equal(parsePropertyFeed(feed(sp).toString()).rows[0].publicationRestricted,false);
 assert.equal(parsePropertyFeed(feed(sp.replace('<website>0','<website>1')).toString()).rows[0].publicationRestricted,true);
});
