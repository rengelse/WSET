import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {upgradeArchive,upgradeCommandFor,targetVersion,currentUpgradeHash} from '../designer/core/server-lifecycle.mjs';
import {recoveryPayload} from '../designer/core/property-service-recovery.mjs';
import {routePermission} from '../designer/core/property-service-client.mjs';
const read=p=>readFileSync(p,'utf8');
test('server policy and all controls are connected without enabling unsupported server',()=>{
 const ui=read('designer/ui/property-service-workspace.js');
 for(const key of ['reducedBadge','badgeDays','autoSpecs','autoMedia'])assert.ok(ui.includes(key));
 for(const key of ['badge_enabled','badge_days','specifications','media'])assert.ok(ui.includes(key));
 assert.ok(ui.includes('policy?.automation_supported'));assert.ok(ui.includes('expected_policy_revision'));
 const worker=read('designer/runtime/property-service/worker.php');
 assert.match(worker,/runAutomaticPrices\(/);assert.match(worker,/runAutomaticContent\(/);assert.match(worker,/expireAutomaticBadges\(/);
});
test('existing permission gates extend to badges and edits',()=>{
 const rights=routePermission('price-policy','POST',{badge_enabled:true,specifications:true,media:true});
 for(const key of ['feeds.automation.configure','properties.price.edit','properties.publish','properties.badges.edit','properties.edit'])assert.ok(rights.includes(key));
});
test('new archive and recovery runtime are pinned; shell command is valid',async()=>{
 assert.equal(targetVersion,'0.4.20');
 const bytes=await upgradeArchive('0.4.18');assert.equal(createHash('sha256').update(bytes).digest('hex'),currentUpgradeHash);
 assert.equal(spawnSync('bash',['-n','-c',upgradeCommandFor('0.4.18',{account:'/home/agency',username:'agency'})]).status,0);
 assert.ok((await recoveryPayload()).size>20);
});
test('actual PHP selective merge regression',{skip:spawnSync('php',['-v']).status!==0?'PHP unavailable':false},()=>{
 const result=spawnSync('php',['tests/complete-feed-automation-v382-fixture.php'],{encoding:'utf8'});assert.equal(result.status,0,result.stdout+result.stderr);
});
