import test from 'node:test';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {normalizeSmtp,privateContactConfig,createContactPasswordStore} from '../designer/core/contact-smtp.mjs';

const smtp={host:'smtp.example.com',port:587,encryption:'starttls',username:'sales@example.com',from:'sales@example.com',to:'office@example.com'};
test('SMTP: validates multiple hosts without provider hardcoding',()=>{
 assert.deepEqual(normalizeSmtp(smtp),smtp);
 assert.deepEqual(normalizeSmtp({...smtp,host:'smtp-cbpms.alwaysdata.net',port:465,encryption:'smtps'}).host,'smtp-cbpms.alwaysdata.net');
 assert.throws(()=>normalizeSmtp({...smtp,host:'smtp.example.com\r\nAttacker'}));
 assert.throws(()=>normalizeSmtp({...smtp,encryption:'none'}));
 assert.throws(()=>normalizeSmtp({...smtp,to:'abc\n@example.com'}));
});
test('SMTP: private config is a PHP array outside public project, with complete fields',()=>{
 const secret='long!password&in-memory';const bytes=privateContactConfig(smtp,secret);
 assert.match(bytes.toString(),/base64_decode/);assert.doesNotMatch(bytes.toString(),/long!password/);
 const encoded=bytes.toString().match(/base64_decode\('([^']+)'\)/)[1];
 assert.deepEqual(JSON.parse(Buffer.from(encoded,'base64').toString()),{...smtp,password:secret});
});
test('SMTP: per-project secrets stay encrypted, isolated and deletable',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'wset-contact-smtp-'));
 try{
  const vault=createContactPasswordStore(dir,{encrypt:s=>Buffer.from(s).toString('base64'),decrypt:s=>Buffer.from(s,'base64').toString()});
  await vault.save('site-aaaa-0001','the-password');assert.equal((await vault.status('site-aaaa-0001')).hasPassword,true);
  assert.equal(await vault.get('site-bbbb-0002'),null);
  const files=await (await import('node:fs/promises')).readdir(dir);assert.equal(files.length,1);
  assert.doesNotMatch((await readFile(join(dir,files[0]),'utf8')),/the-password/);
  await vault.clear('site-aaaa-0001');assert.equal(await vault.get('site-aaaa-0001'),null);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('SMTP: editor and UI settings do not include password in project JSON',async()=>{
 const {readFile}=await import('node:fs/promises');
 const files=['designer/ui/app.js','designer/main.cjs','designer/core/server-manager.mjs','designer/core/editor-operations.mjs'];
 const contents=await Promise.all(files.map(f=>readFile(new URL('../'+f,import.meta.url),'utf8')));
 assert.match(contents[0],/contact-password-save/);assert.match(contents[0],/contact-test-send/);
 assert.match(contents[1],/contactPrivateConfig/);assert.match(contents[2],/cbpm-contact-config.php/);
 assert.match(contents[3],/smtp\.\'/);
 assert.doesNotMatch(contents[0],/data-command="contact:update" data-field="smtp\.password"/);
});
