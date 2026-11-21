const fs=require('fs'),path=require('path');
const S='server';const all=[];const walk=d=>{for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory()){if(f!=='node_modules')walk(p)}else if(/\.(ts|mts)$/.test(f))all.push(p)}};
['server/src','server/scripts','server/tests'].forEach(d=>fs.existsSync(d)&&walk(d));
const importedBy=new Map();
for(const f of all){const src=fs.readFileSync(f,'utf8');const re=/(?:from|import\(|require\()\s*['"](\.{1,2}\/[^'"]+)['"]/g;let m;while((m=re.exec(src))){let t=path.resolve(path.dirname(f),m[1]).replace(/\.(js|ts)$/,'');for(const c of [t+'.ts',t+'/index.ts',t+'.mts']){if(fs.existsSync(c)){const k=path.relative('.',c);(importedBy.get(k)||importedBy.set(k,[]).get(k)).push(path.relative('.',f));break}}}}
const pkg=fs.readFileSync('server/package.json','utf8');
const src=all.filter(f=>f.startsWith(path.join('server','src')));
const orphans=src.filter(f=>!importedBy.has(path.relative('.',f))&&!pkg.includes(path.relative('server',f).split(path.sep).join('/')));
const testOnly=src.filter(f=>{const b=importedBy.get(path.relative('.',f));return b&&b.every(x=>x.includes(path.sep+'tests'+path.sep))});
console.log('orphans (no importer in src/scripts/tests, not in package.json):');orphans.forEach(f=>console.log(' ',f));
console.log('imported only by tests:');testOnly.forEach(f=>console.log(' ',f));
