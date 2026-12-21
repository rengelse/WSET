import test from 'node:test';import assert from 'node:assert/strict';
import {fetchFurnitureFeed} from '../designer/core/furniture-feed-remote.mjs';
const deny=async url=>fetchFurnitureFeed(url,{resolveHost:async()=>[{address:'127.0.0.1',family:4}],request:()=>{throw Error('Should not connect');}});
test('v1.0.70 remote import blocks non-HTTPS and embedded credentials',async()=>{
 await assert.rejects(()=>deny('http://example.com/feed.xml'),/HTTPS/);
 await assert.rejects(()=>deny('https://user:pass@example.com/feed.xml'),/HTTPS/);
 await assert.rejects(()=>deny('https://localhost/feed.xml'),/HTTPS/);
});
test('v1.0.70 remote import rejects DNS records pointing to loopback/private networks before connecting',async()=>{
 await assert.rejects(()=>deny('https://example.com/feed.xml'),/privat/);
 await assert.rejects(()=>fetchFurnitureFeed('https://example.com/f.xml',{resolveHost:async()=>[{address:'1.1.1.1',family:4},{address:'10.0.0.1',family:4}],request:()=>{throw Error('Should not connect');}}),/privat/);
});
