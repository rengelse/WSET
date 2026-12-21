import test from 'node:test';
import assert from 'node:assert/strict';
import events from '../designer/core/project-workspace-events.cjs';
const {propertyActivity}=events;
const now=new Date(2026,11,9,12).getTime(),stamp=(d,h=9)=>new Date(2026,11,d,h).toISOString();
test('Seven local calendar days; property actions only, correct totals and dates',()=>{
 const result=propertyActivity([
 {at:stamp(3),kind:'wset:property:url-approve'},
 {at:stamp(2),kind:'wset:property:url-approve'},
 {at:stamp(9),kind:'feed-sync',priceChanges:3,pending:25},
 {at:stamp(9),kind:'feed-sync',priceChanges:50,ok:false},
 {at:stamp(8),kind:'wset:property:url-review',detail:'price'},
 {at:stamp(8),kind:'wset:property:url-review',detail:'price',changed:false},
 {at:stamp(7),kind:'wset:property:url-review',detail:'changes'},
 {at:stamp(6),kind:'wset:property:url-review',detail:'hide-missing'},
 {at:stamp(6),kind:'wset:property:url-review',detail:'restore-returned'},
 {at:stamp(9,15),kind:'wset:property:url-approve'},
 {at:stamp(9),kind:'visit_start',count:999},
 {at:stamp(9),kind:'contact_submission',count:100},
 {at:stamp(9),kind:'wset:property:url-review',detail:'reject'}],now);
 assert.equal(result.days.length,7);assert.equal(result.days[0].day,'2026-12-03');assert.equal(result.days[6].day,'2026-12-09');assert.deepEqual(result.totals,{approved:1,prices:4,changed:1,availability:2});assert.equal(result.syncs,1);assert.equal(result.days[6].prices,3);assert.equal(result.days[5].prices,1);
});
test('Empty historical data is not replaced with example values or website metrics',()=>{const r=propertyActivity([],now);assert.deepEqual(r.totals,{approved:0,prices:0,changed:0,availability:0});assert.equal(r.syncs,0);assert.ok(r.days.every(d=>d.approved===0&&d.prices===0));});
