import test from 'node:test';
import assert from 'node:assert/strict';
import access from '../designer/core/unified-access.cjs';
import workspace from '../designer/core/project-workspace-access.cjs';
import {readFileSync} from 'node:fs';
const {requiresWebsiteEditor}=access,{protectedAction}=workspace;
test('content publication and managed connection do not require website editing or PIN',()=>{
 for(const kind of ['New','Existing','Furniture','Rentals'])for(const channel of ['wset:publication:start','wset:publication:preview']){assert.equal(requiresWebsiteEditor(channel,[{kind}]),false);assert.equal(protectedAction(channel,[{kind}]),false);}
 for(const channel of ['wset:publication:status','wset:publication:connect']){assert.equal(requiresWebsiteEditor(channel),false);assert.equal(protectedAction(channel),false);}
});
test('website actions and language mutations require both license and PIN',()=>{
 for(const [channel,args] of [['wset:publication:start',[{kind:'website'}]],['cbpm:export',[]],['wset:publish:restore',[]],['wset:publish:folder',[]],['cbpm:language:entries',[]],['cbpm:language:choose-import',[]],['cbpm:language:export',[]],...['language:add','language:remove','language:update','language:translate','language:import','language:auto-translate','language:reorder'].map(action=>['cbpm:change',[{action}]])]){assert.equal(requiresWebsiteEditor(channel,args),true,channel);assert.equal(protectedAction(channel,args),true,channel);}
 for(const channel of ['wset:server:save','wset:server:connect','wset:server:transfer','wset:server:operation','wset:server:list'])assert.equal(requiresWebsiteEditor(channel),false,channel);
});
test('managed connection uses stored project-scoped profile and restricted publication pins destination to profile',()=>{
 const main=readFileSync(new URL('../designer/main.cjs',import.meta.url),'utf8');
 assert.match(main,/handleAuthorized\('wset:publication:connect',withAuthorization\(async id=>/);
 assert.match(main,/if\(profile\.needsPassword\)throw Error/);
 assert.match(main,/await serverManager\.connect\(profile\.id,false\);return true/);
 assert.match(main,/input\.accountRoot!==profile\.accountRoot\|\|input\.webRoot!==profile\.webRoot/);
});
