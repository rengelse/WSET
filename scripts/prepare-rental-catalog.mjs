// Development/transfer utility until the WSET rental workspace is implemented.
import {stat,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {readBoundedZipFile} from '../designer/core/project-archive.mjs';
import {readRentalFolder,readRentalArchive,rentalDeploymentZip} from '../designer/core/rental-catalog.mjs';
const [source,output,manifest='rentals.json']=process.argv.slice(2);
if(!source||!output){console.error('Bruk: npm run rentals:prepare -- <kildemappe eller ZIP> <ny-privat-ZIP> [rentals.xml]');process.exitCode=1;}
else try{
 const input=resolve(source),info=await stat(input);
 const data=info.isDirectory()?await readRentalFolder(input,manifest):await readRentalArchive(await readBoundedZipFile(input,80*1024*1024));
 const bytes=rentalDeploymentZip(data);
 await writeFile(resolve(output),bytes,{flag:'wx'});
 console.log(`${data.catalog.rentals.length} boliger validert; ${data.catalog.rentals.filter(x=>x.status==='published').length} publiserbare poster. Privat ZIP: ${resolve(output)}`);
}catch(e){console.error(e.message);process.exitCode=1;}
