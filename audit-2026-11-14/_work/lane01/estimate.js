// Weighted delivery estimate per capability. Product screens only (REFERENCE_ONLY and BLOCKED excluded).
// Weights: DATA_BACKED .6, TESTED .8, PRODUCTION_READY .9 (capped: Arabic/RTL/tablet/axe "verified" is read from ci.yml text,
// not from a run), IMPLEMENTED content-only .8 (ladder cannot raise it), IMPLEMENTED registry false negatives
// (reads a real API through an accessor the generator misses) .6, other IMPLEMENTED .4.
const fs=require('fs');const M=JSON.parse(fs.readFileSync('project-control/MASTER_REGISTRY.json','utf8'));const C=JSON.parse(fs.readFileSync('project-control/CAPABILITY_REGISTRY.json','utf8'));
const FN=new Set(['D-Accounting-Config','D-Daily-Close','D-Report-Export','D-Notification-Settings','D-System-Status','F-146','F-148']);
const W={DATA_BACKED:.6,TESTED:.8,PRODUCTION_READY:.9};const by=new Map(M.entries.map(e=>[e.screenId,e]));
let T={n:0,w:0,t:0};const rows=[];
for(const c of C.capabilities){let n=0,w=0,t=0;for(const id of c.screens){const e=by.get(id);if(!e||e.status==='REFERENCE_ONLY'||e.status==='BLOCKED')continue;n++;
 let x=W[e.status];if(x===undefined)x=FN.has(id)?.6:e.flags.includes('CONTENT_ONLY')?.8:.4;w+=x;if(e.status==='TESTED'||e.status==='PRODUCTION_READY')t++;}
 rows.push({cap:c.id,productScreens:n,weightedPct:n?Math.round(100*w/n):null,testedOrAbovePct:n?Math.round(100*t/n):null});T.n+=n;T.w+=w;T.t+=t;}
console.table(rows);console.log('ALL product',T.n,'weighted',Math.round(100*T.w/T.n)+'%','tested+',T.t,Math.round(100*T.t/T.n)+'%');
