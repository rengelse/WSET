import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {patchEstateRenderer,patchEstateSearch} from '../designer/core/analytics-publication.mjs';

// Verifies the renderer ABI rather than fixed hashes that break when WSET
// changes the validated import-storage paths during export.
const listing = `<?php
$view='detail';$shell='x';
require $shell . '-open.php';
?>
<form id="cbpm-property-search" class="cbpm-sale-filters" method="get" action="<?=cbpmEscape($basePath)?>" role="search">`;
const search = `async function updateCatalogue(destination,{push=true}={}) {const url=new URL(destination,location.href);old.replaceWith(replacement);params.delete('page');url.search=params.toString();updateCatalogue(url);const sortform='cbpm-sale-sortform';updateCatalogue(formUrl(input.form));updateCatalogue(formUrl(e.target.form));}`;
test('Analytics property renderer accepts WSET-stamped sources without trusting arbitrary injection', () => {
 const result=patchEstateRenderer(listing+"\n// storage/imports/Property/New\n");
 assert.match(result, /propertyContext/);
 assert.match(result, /wset-analytics-page/);
 assert.throws(()=>patchEstateRenderer(result),/Ukjent/);
 assert.throws(()=>patchEstateRenderer(listing.replace("require $shell . '-open.php';", 'echo "invalid";')),/Ukjent/);
 assert.throws(()=>patchEstateRenderer(listing.replace('cbpm-property-search','not-property')),/Ukjent/);
});
test('Analytics search adapter accepts WSET-stamped source but rejects missing anchors', () => {
 const result=patchEstateSearch(search+'\n// current route\n');
 assert.match(result,/WsetAnalyticsEstate/);
 assert.throws(()=>patchEstateSearch(result),/Ukjent/);
 assert.throws(()=>patchEstateSearch(search.replace('old.replaceWith(replacement);','')),/Ukjent/);
});
test('Current published MAL-01 runtime can be instrumented when template archive is available',{skip:!process.env.WSET_TEST_LATEST_MAL01_ZIP},()=>{
 const zip=process.env.WSET_TEST_LATEST_MAL01_ZIP;
 const listingText=execFileSync('unzip',['-p',zip,'server/property/runtime/listing.php']).toString();
 const searchText=execFileSync('unzip',['-p',zip,'server/property/runtime/property-search.js']).toString();
 assert.match(patchEstateRenderer(listingText),/wset-analytics-page/);
 assert.match(patchEstateSearch(searchText),/WsetAnalyticsEstate/);
});
