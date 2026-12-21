/** Mandatory real runtime gate. Does not allow the trusted fixture test harness. */
import {sandboxAvailable} from '../designer/core/template-renderer-sandbox.mjs';
import {spawnSync} from 'node:child_process';
if(!sandboxAvailable()){console.error('BLOCKED: QuickJS WebAssembly runtime is not installed/initialized.');process.exit(1);}
for(const name of ['WSET_V117_TEMPLATE_ROOT','WSET_V117_ARCHIVE_ROOT','WSET_V117_STATIC_ROOT'])if(!process.env[name]){console.error('BLOCKED: missing external fixture root '+name);process.exit(1);}
const r=spawnSync(process.execPath,['--test','tests/universal-template-v117.test.mjs'],{stdio:'inherit',env:process.env});process.exit(r.status??1);
