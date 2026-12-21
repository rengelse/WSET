import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../designer/ui/'+n,import.meta.url),'utf8');
const html=read('index.html'),header=html.match(/<header class="topbar">[\s\S]*?<\/header>/)[0],app=read('app.js');
test('Topbar only: server state and settings gear removed; existing project, update alert and edit controls remain',()=>{
 assert.doesNotMatch(header,/workspace-server-state|app-options|⚙/);assert.doesNotMatch(app,/workspace-server-state|\.app-options/);
 for(const id of ['project-context','workspace-project-picker','app-version','app-update-alert','workspace-bell','workspace-mode','undo-btn','redo-btn','save-btn','designer-ui-language','wset-account-open'])assert.equal(header.split(`id="${id}"`).length,2,id);
 assert.match(header,/id="save-btn"[\s\S]*?class="designer-ui-language-picker topbar-language-picker"[\s\S]*?id="wset-account-open"/);
 assert.match(header,/id="designer-ui-language"[^>]*aria-label="Grensesnittspråk"/);
 assert.match(header,/<option value="no">Norsk<\/option><option value="en">English<\/option><option value="es">Español<\/option>/);
});
test('Account menu preserves actions and licensed vault entry, preserves profile/license status, and closes before opening settings dialogs',()=>{
 const menu=header.slice(header.indexOf('id="wset-account-menu"'));
 assert.deepEqual([...menu.matchAll(/<button type="button" (?:data-account-action|id)="([^"]+)"/g)].map(m=>m[1]),['profile','sync-license','desktop-settings-open','app-update-open','workspace-settings-open','vault-open','switch','logout']);
 assert.match(menu,/id="vault-open" hidden/);assert.equal(menu.match(/<hr>/g).length,2);assert.match(menu,/id="wa-menu-license"/);
 assert.match(app,/closest\('#app-update-open,#workspace-settings-open'\)\)\{closeMenu\(\);button.focus\(\);\}\},true\)/);
 assert.match(read('application-updater.js'),/\$\('app-update-open'\)\.addEventListener\('click',open\)/);
 assert.match(read('workspace.js'),/\$\('workspace-settings-open'\)\.addEventListener\('click',open\)/);
});
test('Release version and all three interface language bindings remain consistent',()=>{
 const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url))).version;assert.match(version,/^\d+\.\d+\.\d+$/);assert.ok(html.includes('WSET v'+version),'Topbar must display the packaged version');
 const i18n=read('app-i18n.js');assert.match(i18n,/'Synkroniser lisens':\['Sync license','Sincronizar licencia'\]/);assert.match(i18n,/designer-ui-language'\)\?\.addEventListener\('change',e=>setLanguage\(e.target.value\)\)/);
 assert.match(i18n,/flag\.src=`\.\/flags\/\$\{next\}\.svg`/);
});

test('Logout from publishing resets the view before rendering with no active project',()=>{const reset=app.slice(app.indexOf('const clearSessionView='),app.indexOf('const clearSessionView=')+1800);assert.match(reset,/sessionAccess=null;current=null;area='overview';workspaceData=null;/);assert.match(reset,/projectExportVersions\.clear\(\)/);assert.match(reset,/workspaceMemory\.clear\(\)/);assert.match(app,/await api\.accountLogout\(\);profile=null;clearSessionView\(\);render\(\);await showLogin\(\)/);});
