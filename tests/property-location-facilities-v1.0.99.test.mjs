import test from 'node:test';
import assert from 'node:assert/strict';
import {createGeocoder} from '../designer/core/property-geocoding.mjs';
test('Reverse geocoding uses exact selected coordinates and returns structured nearest address',async()=>{
 const requests=[];const api=createGeocoder(async url=>{requests.push(url);return Response.json({type:'portal',address:'CALLE DEL MAR',portalNumber:12,muni:'Torrevieja',province:'Alicante',lat:37.98,lng:-0.68});});
 const query={latitude:'37.978700',longitude:'-0.680200',country:'Spain'};
 assert.deepEqual(await api.reverse(query),{town:'Torrevieja',province:'Alicante',location_detail:'CALLE DEL MAR 12',country:'Spain'});
 assert.equal(requests[0].pathname,'/geocoder/api/geocoder/reverseGeocode');assert.equal(requests[0].searchParams.get('lat'),'37.978700');assert.equal(requests[0].searchParams.get('lon'),'-0.680200');await api.reverse(query);assert.equal(requests.length,1);
 await assert.rejects(()=>api.reverse({...query,country:'Norway'}),/Spania/);await assert.rejects(()=>api.reverse({...query,latitude:'100'}),/koordinater/);await assert.rejects(()=>api.reverse({...query,latitude:''}),/koordinater/);
});
test('Empty and malformed reverse responses never manufacture an address',async()=>{
 for(const body of [{},{address:'',province:'',muni:''},[],null,{error:'No result'},{state:1,type:'portal',address:'Error',province:'Unknown'}]){const api=createGeocoder(async()=>Response.json(body));assert.equal(await api.reverse({latitude:38,longitude:-.7,country:'ES'}),null);}
 const api=createGeocoder(async()=>new Response('',{status:503}));await assert.rejects(()=>api.reverse({latitude:38,longitude:-.7,country:'ES'}),/503/);
});
test('Forward selection returns city and province, but does not invent street address for city results',async()=>{
 const api=createGeocoder(async()=>Response.json([{id:'1',type:'municipality',name:'Rojales',municipality:'Rojales',province:'Alicante',lat:38.1,lng:-.7}]));await api.search({query:'Rojales',country:'Spain'});assert.deepEqual(await api.select(0),{latitude:'38.100000',longitude:'-0.700000',town:'Rojales',province:'Alicante',country:'Spain'});
});
