import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=n=>readFile('designer/ui/'+n,'utf8');
test('Topbar displays project context without a project switch or duplicate actions',async()=>{
 const html=await read('index.html'), app=await read('app.js'), css=await read('style.css');
 const header=html.match(/<header class="topbar">[\s\S]*?<\/header>/)[0];
 assert.match(header,/<div id="project-context"[^>]*role="status"/);
 assert.match(header,/id="project-empty">Ingen aktive prosjekter/);
 for(const id of ['project-switch','project-popover','recent-project-list','copy-btn','open-btn','import-project-btn','export-project-btn','save-template-btn','template-library-open']){assert.ok(!header.includes(`id="${id}"`),id);assert.ok(!app.includes(`$('${id}')`),id);}
 assert.doesNotMatch(css,/\.project-popover|\.project-switch|\.project-menu-actions/);
 assert.match(app,/updateProjectContext\(\);\$\('dirty-tag'\)/);
});
test('Project management retains original import, open, copy and both archive export routes',async()=>{
 const app=await read('app.js'), dashboard=await read('project-dashboard.js');
 assert.match(dashboard,/el\('summary','Åpne nettsted'/);
 assert.doesNotMatch(dashboard,/utility\('Importer ZIP','import'\)/);
 assert.match(dashboard,/utility\('Åpne prosjektmappe','open'\)/);
 assert.match(dashboard,/\['Kopier prosjekt',\(\)=>copy\(p\)/);
 assert.match(dashboard,/\['Eksporter prosjekt-ZIP',\(\)=>exportProject\(p\)/);
 assert.match(dashboard,/\['Lagre som mal-ZIP',\(\)=>exportTemplate\(p\)/);
 assert.match(app,/exportTemplate:async p=>\{if\(await ensure\(p\)\)await exportEditable\('template'\);\}/);
});
test('Application settings keep unique existing bindings and translations',async()=>{
 const html=await read('index.html'), i18n=await read('app-i18n.js');
 for(const id of ['designer-ui-language','app-update-open','workspace-settings-open'])assert.equal(html.split(`id="${id}"`).length,2);
 assert.doesNotMatch(html,/id="translation-settings-open"/);
 for(const label of ['Programinnstillinger','Programoppdateringer','Arbeidsområde','Oversettelse','Ingen aktive prosjekter','Lagre som mal-ZIP'])assert.ok(i18n.includes(`'${label}':`),label);
 assert.match(await read('workspace.js'),/\$\('workspace-settings-open'\)\.addEventListener\('click',open\)/);
 assert.match(await read('application-updater.js'),/\$\('app-update-open'\)\.addEventListener\('click',open\)/);
});
