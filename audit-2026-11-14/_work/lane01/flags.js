const fs=require('fs');const M=JSON.parse(fs.readFileSync('project-control/MASTER_REGISTRY.json','utf8'));
const f=(fl)=>M.entries.filter(e=>e.flags.includes(fl));
for(const fl of ['MOCK_ONLY','NO_BACKEND','NO_CONTENT_ASSERTION','PLACEHOLDER','DUPLICATE','NO_RBAC_MODULE','RTL_BROKEN','MOBILE_MISSING','TABLET_MISSING','ARABIC_MISSING']){const l=f(fl);console.log(fl,l.length);for(const e of l.slice(0,60))console.log('   ',e.screenId,e.route,e.status,e.category);}
const rwa=M.entries.filter(e=>['IMPLEMENTED','DATA_BACKED','TESTED','PRODUCTION_READY','BLOCKED'].includes(e.status)&&!e.e2eContent);
console.log('rendered without e2eContent (any category):',rwa.length);for(const e of rwa)console.log('   ',e.screenId,e.route,e.status,e.category);
console.log('unregisteredDesigns',JSON.stringify(M.unregisteredDesigns));
console.log('orphans',M.orphanScreenFiles.length);M.orphanScreenFiles.forEach((o,i)=>console.log('  ',i+1,o));
const flagCounts={};for(const e of M.entries)for(const x of e.flags)flagCounts[x]=(flagCounts[x]||0)+1;console.log(JSON.stringify(flagCounts));
const owners={};for(const e of M.entries.filter(e=>e.status==='DATA_BACKED'))owners[e.owner]=(owners[e.owner]||0)+1;console.log('DATA_BACKED owners',JSON.stringify(owners));
