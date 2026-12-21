import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=async path=>readFile(new URL(path,import.meta.url),'utf8');
test('No new customer or register management screens are shown; original areas remain', async()=>{
 const html=await read('../designer/ui/index.html');
 assert.match(html,/data-area="properties"/);
 assert.match(html,/data-area="furniture"/);
 for (const unsupported of ['data-register-open','register-switcher','register-create-dialog','register-select','Kunderegister','Ny kunde','Innholdsregistre'])assert.equal(html.includes(unsupported),false,unsupported);
});
test('No customer selector events or separate register selection exposed to users', async()=>{
 const app=await read('../designer/ui/app.js');
 const preload=await read('../designer/preload.cjs');
 const main=await read('../designer/main.cjs');
 for(const forbidden of ['register-select','renderRegisterOptions','register-create','registerList'])assert.equal(app.includes(forbidden),false,forbidden);
 assert.equal(preload.includes('registerList:'),false);
 assert.match(preload,/registerOpen:\(\)=>invoke\('wset:register:open'\)/);
 assert.doesNotMatch(main,/handleAuthorized\('wset:register:list'/);
 assert.match(main,/const id='standard';/);
 assert.match(app,/openRegister\(next\)/);
});

test('Project creation and project overview contain no customer management controls',async()=>{
 const creation=await read('../designer/ui/project-creation.js');
 const dashboard=await read('../designer/ui/project-dashboard.js');
 for(const source of [creation,dashboard])for(const forbidden of ['Kunde (valgfritt)','Skriv inn kundenavn','Kundegodkjenning',"['customer','Kunde'",'p.dashboard?.customer'])assert.equal(source.includes(forbidden),false,forbidden);
});
