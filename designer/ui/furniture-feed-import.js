/* Standalone furniture data import. XML uses the explicitly documented WSET schema,
   never arbitrary XML evaluation or HTML; remote URLs and image downloads are not handled here. */
'use strict';
window.wsetFurnitureFeedImport = (()=>{
 function txt(el,name){return el?.querySelector(`:scope > ${name}`)?.textContent?.trim()||'';}
 function lang(el,name){const node=el?.querySelector(`:scope > ${name}`),o={};if(!node)return o;
  for(const t of node.querySelectorAll(':scope > text')){const code=t.getAttribute('lang');if(/^(no|en|es)$/.test(code))o[code]=t.textContent.trim();}
  if(!Object.keys(o).length&&node.textContent.trim())o.no=node.textContent.trim();return o;
 }
 function parseXML(xml){
  if(xml.length>1500000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('XML inneholder en forbudt deklarasjon eller er for stor.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror')||doc.documentElement.tagName!=='furnitureCatalog'||doc.documentElement.getAttribute('version')!=='1')throw Error('Forventet <furnitureCatalog version="1">.');
  const suppliers=[...doc.querySelectorAll('furnitureCatalog > suppliers > supplier')].map(node=>({id:node.getAttribute('id')||'',name:txt(node,'name'),website:txt(node,'website'),status:txt(node,'status')||'active'}));
  const packages=[...doc.querySelectorAll('furnitureCatalog > packages > package')].map(p=>{
   const price=p.querySelector(':scope > price');const roomNodes=[...p.querySelectorAll(':scope > rooms > room')];
   const media=p.querySelector(':scope > media');
   return {id:p.getAttribute('id')||'',slug:txt(p,'slug'),supplierId:txt(p,'supplierId'),category:txt(p,'category')||'complete',
    title:lang(p,'title'),summary:lang(p,'summary'),description:lang(p,'description'),status:txt(p,'status')||'draft',isDemo:txt(p,'isDemo')==='true',
    bedrooms:Number(txt(p,'bedrooms')||0),propertyTypes:[...p.querySelectorAll(':scope > propertyTypes > type')].map(x=>x.textContent.trim()),
    price:{kind:price?.getAttribute('kind')||'request',amount:price?.getAttribute('amount')||null,taxIncluded:price?.getAttribute('taxIncluded')==='true',deliveryIncluded:price?.getAttribute('deliveryIncluded')==='true',installationIncluded:price?.getAttribute('installationIncluded')==='true'},
    media:{cover:txt(media,'cover'),gallery:[...media?.querySelectorAll(':scope > gallery > image')||[]].map(x=>x.textContent.trim())},
    rooms:roomNodes.map(r=>({id:r.getAttribute('id')||'',title:lang(r,'title'),items:[...r.querySelectorAll(':scope > item')].map(i=>({id:i.getAttribute('id')||'',label:lang(i,'label'),quantity:Number(i.getAttribute('quantity')||1),...(i.querySelector(':scope > description')?{description:lang(i,'description')}:{}),...(txt(i,'image')?{image:txt(i,'image')}:{}),...(i.getAttribute('unitPrice')?{unitPrice:Number(i.getAttribute('unitPrice'))}:{})}))})),
    highlights:[...p.querySelectorAll(':scope > highlights > highlight')].map(i=>({text:lang(i,'text')})),
    options:[...p.querySelectorAll(':scope > options > option')].map(i=>({text:lang(i,'text')})),
    delivery:{description:lang(p.querySelector(':scope > delivery'),'description'),included:txt(p.querySelector(':scope > delivery'),'included')==='true'},
    faq:[...p.querySelectorAll(':scope > faq > entry')].map(f=>({question:lang(f,'question'),answer:lang(f,'answer')})),
    linkedProperties:[...p.querySelectorAll(':scope > linkedProperties > ref')].map(x=>x.textContent.trim())};
  });
  return {version:1,suppliers,packages};
 }
 function parse(filename,content){const ext=filename.split('.').at(-1)?.toLowerCase();
  const result=ext==='xml'?parseXML(content):ext==='json'?JSON.parse(content):null;
  if(!result||result.version!==1||!Array.isArray(result.suppliers)||!Array.isArray(result.packages))throw Error('Ukjent filformat. Bruk WSET furnitureCatalog XML/JSON v1.');
  if(result.suppliers.length>100||result.packages.length>500)throw Error('For mange pakker i importfilen.');return result;
 }
 return {parse,parseXML};
})();
