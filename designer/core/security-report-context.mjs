/** Local reporting provenance; never a publication/deployment authorization. */
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const isHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const ref=r=>r&&typeof r.id==='string'&&typeof r.version==='string'&&isHash(r.checksum)?{id:r.id,version:r.version,checksum:r.checksum}:null;
const template=t=>t&&typeof t.id==='string'&&typeof (t.templateVersion||t.version)==='string'?{id:t.id,version:t.templateVersion||t.version}:null;
export function securityReportContext(project,{kind,moduleRef=null,origin=null,stage,exportInfo=null,target=null}={}){
 if(!['local','live','server'].includes(kind))throw Error('Invalid security report kind');
 const site=project.site||{},languages=(site.languages||[]).filter(l=>l.enabled!==false).map(l=>l.code);
 const e=exportInfo,publication=e&&Array.isArray(e.digests)&&e.digests.length===2&&e.digests.every(isHash)?{
  publicSha256:e.digests[0],privateSha256:e.digests[1],manifestSha256:isHash(e.securityManifestDigest)?e.securityManifestDigest:null,
  inputSha256:isHash(e.inputFingerprint?.digest||e.inputDigest)?(e.inputFingerprint?.digest||e.inputDigest):null
 }:null;
 return {schema:'wset-security-report-context-v1',kind,stage,at:new Date().toISOString(),
  module:ref(moduleRef),template:template(project.template),siteSha256:sha(JSON.stringify(site)),
  projectRevision:isHash(project.revision)?project.revision:null,origin:origin||null,languages,
  analytics:site.websiteAnalytics?.enabled===true,publication,
  target:target?{profileId:target.profileId,accountRoot:target.accountRoot,webRoot:target.webRoot}:null};
}
export function bindSecurityReport(report,context){return {...report,reportContext:context};}
function compare(a,b){return a&&b?JSON.stringify(a)===JSON.stringify(b)?'matches':'changed':'unknown';}
export function securityReportEvidence(report,current,{kind,exportInfo=null}={}){
 if(!report)return null;
 const c=report.reportContext;
 if(c?.schema!=='wset-security-report-context-v1'||c.kind!==kind)return {binding:'legacy_unbound'};
 const context=current,publication=c.publication;
 const expected=exportInfo&&Array.isArray(exportInfo.digests)?{publicSha256:exportInfo.digests[0],privateSha256:exportInfo.digests[1]}:null;
 return {binding:'recorded',module:compare(c.module,context.module),template:compare(c.template,context.template),
  settings:compare(c.siteSha256,context.siteSha256),revision:compare(c.projectRevision,context.projectRevision),
  origin:kind==='local'?'not_applicable':compare(c.origin,context.origin),
  languages:compare(c.languages,context.languages),analytics:c.analytics===context.analytics?'matches':'changed',
  exportReceipt:publication&&expected?compare({publicSha256:publication.publicSha256,privateSha256:publication.privateSha256},expected):'unknown',
  // Never imply live content or files were compared with the recorded archive digests.
  liveBytesVerified:false};
}
