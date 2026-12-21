// Read-only live check: no project files, no credentials, no publication.
import {fetchFeedBytes,validateSnapshot} from '../designer/core/property-url-feeds.mjs';
import {validateOfficialKyero} from '../designer/core/kyero-schema.mjs';
const url='https://www.redsp.net/trial/trial-feed-kyero.xml';
try{const bytes=await fetchFeedBytes(url);const structural=validateSnapshot(bytes);const schema=await validateOfficialKyero(bytes);console.log(JSON.stringify({status:'passed',count:structural.rows.length,...schema},null,2));}catch(error){console.error('RedSP live check failed. No data changed. '+error.message);process.exitCode=1;}
