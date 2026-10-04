import { readFileSync } from 'node:fs';
const r = JSON.parse(readFileSync('project-control/MASTER_REGISTRY.json', 'utf8'));

const statusCounts = {};
const dataBackedFalse = [];

for (const e of r.entries) {
  const key = e.status + '|' + e.dataBacked;
  statusCounts[key] = (statusCounts[key] || 0) + 1;
  if (e.dataBacked === false) {
    dataBackedFalse.push(e);
  }
}

console.log('Status|dataBacked counts:');
for (const [k, v] of Object.entries(statusCounts).sort((a,b)=>b[1]-a[1])) {
  console.log(k.padEnd(30), v);
}

console.log('\nTotal entries:', r.entries.length);
console.log('dataBacked=false:', dataBackedFalse.length);

const withNoBackend = r.entries.filter(e => e.noBackend === true);
console.log('explicit noBackend=true:', withNoBackend.length);

const withBackend = r.entries.filter(e => e.backend !== undefined);
console.log('has backend field:', withBackend.length);
if (withBackend.length > 0) {
  const backendValues = [...new Set(withBackend.map(e => e.backend))];
  console.log('sample backend values:', backendValues.slice(0, 10));
}

const withFM = r.entries.filter(e => e.featureMapSource && e.featureMapSource.length > 0);
console.log('\nHas featureMapSource:', withFM.length);

const fmNoData = r.entries.filter(e => e.featureMapSource && e.featureMapSource.length > 0 && e.dataBacked === false);
console.log('featureMapSource + !dataBacked:', fmNoData.length);

const blocked = r.entries.filter(e => e.status === 'BLOCKED');
console.log('\nBLOCKED status count:', blocked.length);
console.log('BLOCKED domains:');
const blockedByDomain = {};
for (const e of blocked) {
  const d = e.domain || 'none';
  blockedByDomain[d] = (blockedByDomain[d] || 0) + 1;
}
for (const [d, c] of Object.entries(blockedByDomain).sort((a,b)=>b[1]-a[1])) {
  console.log(d.padEnd(16), c);
}

// Check featuremap domain specifically
const featuremapEntries = r.entries.filter(e => e.domain === 'featuremap');
console.log('\nfeaturemap domain total:', featuremapEntries.length);
const fmDataBacked = featuremapEntries.filter(e => e.dataBacked === true);
console.log('featuremap dataBacked=true:', fmDataBacked.length);
console.log('featuremap dataBacked=false:', featuremapEntries.length - fmDataBacked.length);

// Check what the BLK-013 blocker says - 115 rendered capabilities with no backend
// Let's see if it's the featuremap domain entries with dataBacked=false
const featuremapNoBackend = featuremapEntries.filter(e => e.dataBacked === false);
console.log('\nFeaturemap dataBacked=false entries:');
for (const e of featuremapEntries.filter(e => e.dataBacked === false).slice(0, 20)) {
  console.log('  ', e.screenId, e.name, e.route);
}
if (featuremapEntries.filter(e => e.dataBacked === false).length > 20) {
  console.log('  ... and', featuremapEntries.filter(e => e.dataBacked === false).length - 20, 'more');
}

// Also check the blocked ones - are they the ones with no backend?
const blockedNoData = blocked.filter(e => e.dataBacked === false);
console.log('\nBLOCKED + !dataBacked:', blockedNoData.length);
"