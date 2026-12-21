import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=n=>readFileSync(new URL('../designer/ui/'+n,import.meta.url),'utf8');
const ctx={window:{}};runInNewContext(read('workspace-kpi.js'),ctx);const {render,glyph,toneFor}=ctx.window.wsetKpi;
test('one presentation renderer for the operational overview, editing overview, property, content and diagnostics',()=>{
 for(const name of ['app.js','property-manager.js','content-register.js','server-diagnostics.js']){
  assert.match(read(name),/window\.wsetKpi\.render\(/);assert.doesNotMatch(read(name),/class="health-metric workspace-kpi/);
 }
 const index=read('index.html');assert.ok(index.indexOf('workspace-kpi.js')<index.indexOf('property-manager.js'));assert.ok(index.indexOf('workspace-kpi.js')<index.indexOf('app.js'));
 for(const n of ['project-workspace.css','overview-dashboard.css','server-workspace.css']) assert.doesNotMatch(read(n),/\.workspace-kpi[^{}]*\{/);
});
test('overview palette roles are stable and independent of filter selection',()=>{
 assert.deepEqual(['published','new','price','missing'].map(toneFor),['positive','warning','info','danger']);
 for(const selected of [true,false]){
  const html=render({label:'Alle',value:12,icon:'published',tone:'positive',action:{'data-development-view':'all'},selected});
  assert.match(html,/data-kpi-tone="positive"/);assert.match(html,new RegExp('aria-pressed="'+selected+'"'));assert.match(html,/data-development-view="all"/);assert.ok(html.includes(glyph('published')));
 }
 assert.match(read('style.css'),/aria-pressed=true\]\{border-color:#a8c5ed;background:#fff\}/);
});
test('text and action attributes are escaped; disabled and routing preserved',()=>{
 const html=render({label:'<img>',value:'"&',note:'<script>',action:{'data-value':'" onmouseover="x','onclick':'bad'},disabled:true});
 assert.match(html,/&lt;img&gt;/);assert.match(html,/&quot;&amp;/);assert.match(html,/&lt;script&gt;/);assert.match(html,/data-value="&quot; onmouseover=&quot;x" disabled/);assert.doesNotMatch(html,/ onclick=/);
});
test('read-only diagnostics preserve progress, omit nonfinite progress, adapt long text',()=>{
 const html=render({label:'Disk',value:'1557 GiB / 1934 GiB',progress:81});assert.match(html,/^<article/);assert.match(html,/workspace-kpi-value-long/);assert.match(html,/<progress max="100" value="81"/);assert.doesNotMatch(html,/aria-pressed/);
 assert.doesNotMatch(render({progress:Infinity}),/<progress/);assert.match(render({progress:130}),/value="100"/);
});
test('dynamic publication status IDs are preserved',()=>{
 const html=render({publication:true,valueId:'overview-publication-date',noteId:'overview-publication-status',action:{'data-overview-area':'publishing'}});assert.match(html,/id="overview-publication-date"/);assert.match(html,/id="overview-publication-status"/);assert.match(html,/data-overview-area="publishing"/);
});
