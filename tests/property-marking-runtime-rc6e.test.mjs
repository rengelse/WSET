import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {patchPropertyRuntime} from './legacy-reference/property-marking-publication.mjs';
import {readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
const path='api/property/json-catalogue.php';
const modern=`<?php
function cbpmReadPublishedPropertiesLocked(string $siteRoot): array {
    $mark=$marksByFolder[$folder][cbpmDevelopmentIdentity($source['code'],$item['external_id'])]??[];
    if(($mark['visible']??true)===false)continue;
    $item['availability']=in_array($status,['available','reserved','sold'],true)?$status:'available';
}`;
test('RC6-E uses existing locked catalogue marking data without another metadata reader',()=>{
 const out=patchPropertyRuntime(path,modern);
 assert.match(out,/function cbpmWsetMarks\(/);assert.doesNotMatch(out,/function cbpmWsetReadMarkings\(/);
 assert.match(out,/\$item\['wset_marking'\]=\['status'=>\$item\['availability'\]/);
 assert.match(out,/autoReducedUntil/);
 assert.ok(out.indexOf("if(($mark['visible']??true)===false)continue;")<out.indexOf("$item['wset_marking']="));
 assert.equal(patchPropertyRuntime(path,out),out);
});
test('RC6-E rejects unknown locked catalogue rather than bypassing marking validation',()=>{
 assert.throws(()=>patchPropertyRuntime(path,modern.replace('===false)continue;','===true)continue;')), /ukjent runtime/);
});
test('RC6-E preserves older catalogue marking adapter',()=>{
 const raw=`<?php\nfunction cbpmReadPublishedProperties(): array {\n    $items=[];$usedIds=[];\n            $item['publication_status']='published';\n}`;
 const out=patchPropertyRuntime(path,raw);assert.match(out,/function cbpmWsetReadMarkings\(/);assert.match(out,/function cbpmWsetMarks\(/);assert.equal(patchPropertyRuntime(path,out),out);
});
test('RC6-E actual MAL package: all three publication runtime files compile idempotently',{skip:!process.env.WSET_TEST_MARKING_TEMPLATE_ZIP},async()=>{
 const entries=new Map(readSafeProjectZipEntries(await readFile(process.env.WSET_TEST_MARKING_TEMPLATE_ZIP)).map(x=>[x.name,x.bytes.toString('utf8')]));
 for(const [file,output] of [['json-catalogue.php',path],['listing.php','api/property/listing.php'],['property-modules.css','assets/css/property-modules.css']]){
  const text=entries.get('server/property/runtime/'+file);assert.ok(text);const patched=patchPropertyRuntime(output,text);assert.notEqual(patched,text);assert.equal(patchPropertyRuntime(output,patched),patched);
 }
});
