'use strict';
// Build-host only: use the pinned release profile by default. No credentials in source or package.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),file=path.join(root,'designer/core/release-license-config.json');
const {validateReleaseConfig}=require('../designer/core/release-license-config.cjs');
function productionProfile(source,env=process.env){
 const prior=validateReleaseConfig(source);
 const service=env.WSET_PRODUCTION_LICENSE_URL||(prior.channel==='production'?prior.service:null),trustFile=env.WSET_PRODUCTION_MODULE_TRUST_FILE;
 if(!service)throw Error('Angi WSET_PRODUCTION_LICENSE_URL.');
 const config={channel:'production',service,moduleTrust:trustFile?JSON.parse(fs.readFileSync(trustFile,'utf8')):prior.moduleTrust,offlineSigningKey:env.WSET_OFFLINE_SIGNING_KEY||prior.offlineSigningKey||null};
 if(new URL(service).origin!==prior.service&&!env.WSET_OFFLINE_SIGNING_KEY)throw Error('Ved endret serveradresse må administrator angi den verifiserte offentlige signeringsnøkkelen eksplisitt.');
 if(!config.offlineSigningKey)throw Error('Angi WSET_OFFLINE_SIGNING_KEY (offentlig Ed25519-nøkkel fra License Manager).');
 return validateReleaseConfig(config);
}
function main(){
 const original=fs.readFileSync(file),profile=productionProfile(JSON.parse(original));
 const {testMode,...config}=profile;
 try{fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n');const run=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['run','dist'],{cwd:root,stdio:'inherit',shell:process.platform==='win32',env:{...process.env,WSET_REQUIRE_CODE_SIGNING:'1'}});if(run.error)throw run.error;if(run.status!==0)process.exitCode=run.status||1;}finally{fs.writeFileSync(file,original);}
}
if(require.main===module){try{main();}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={productionProfile};
