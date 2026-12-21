import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {patchConversionContact} from '../designer/core/analytics-conversion-adapter.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const old='8bac55240bac0f6b8cf7acefae460c2efbdd8afe2294ba53b7a742aec24bc18b';
const current='220c966cd1e3ab66c9d7a954a7a8cad302af8a4805c2a6fbd4c8a3894eccb601';
const approved=[old,current];
const zip=process.env.WSET_TEST_MAL12_ZIP;
const read=()=>execFileSync('unzip',['-p',zip,'server/contact/contact.php'],{encoding:'utf8'});
test('Current exact SMTP endpoint retains failure handling and logs only after send success',{skip:!zip},()=>{
 const source=read();assert.equal(digest(source),current);
 const patched=patchConversionContact(source,approved);
 assert.equal(patched.split('$mail->send()').length,2);
 assert.match(patched,/if \(!\$mail->send\(\)\) cbpm_reply\(502\);\s+try\{[^\n]*waConversionSubmission[^\n]*\n    cbpm_reply\(200, true\);/);
 assert.equal(patched.replace(/\n    try\{\$wa=dirname\(__DIR__,2\)[^\n]+\n    cbpm_reply\(200, true\);/,'\n    cbpm_reply(200, true);'),source);
 assert.match(execFileSync('php',['-l'],{input:patched,encoding:'utf8'}),/No syntax errors/);
 assert.throws(()=>patchConversionContact(source, [old]),/ikke godkjent/);
 assert.throws(()=>patchConversionContact(source+'\n',approved),/ikke godkjent/);
 assert.throws(()=>patchConversionContact(patched,approved),/ikke godkjent/);
});
test('Legacy patch retains original success-only hook and exact anchor check',()=>{
 const source='<?php\n    $mail->send();\n    cbpm_reply(200, true);';
 // Synthetic fixture approved explicitly for this unit test only.
 const patched=patchConversionContact(source,[digest(source)]);
 assert.match(patched,/\$waSent=\$mail->send\(\);\s+try\{if\(\$waSent===true\)/);
 assert.throws(()=>patchConversionContact(source,approved),/ikke godkjent/);
 const changed=source.replace('$mail->send();','$mail->send2();');
 assert.throws(()=>patchConversionContact(changed,[digest(changed)]),/Ukjent kontaktintegrasjon/);
});
test('Publication adapter explicitly permits only the reviewed old and new contact hashes',()=>{
 const source=readFileSync(new URL('../designer/core/analytics-publication.mjs',import.meta.url),'utf8');
 assert.ok(source.includes(`['${old}','${current}']`));
});
