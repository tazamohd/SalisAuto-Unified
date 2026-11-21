import fs from 'node:fs'; import path from 'node:path'
const root='C:/Users/Salisco/OneDrive/Desktop/SalisAuto-Unified/server'
const walk=(d,o=[])=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){if(e.name==='node_modules'||e.name==='var')continue;const p=path.join(d,e.name);e.isDirectory()?walk(p,o):/\.ts$/.test(e.name)&&o.push(p)}return o}
const src=walk(root+'/src'), tests=walk(root+'/tests').filter(f=>/\.test\.ts$/.test(f)||true)
const corpus=tests.map(f=>fs.readFileSync(f,'utf8')).join('\n')
const re=/\b(?:app|r|router|fastify|scope|api|server|instance)\.(get|post|put|patch|delete)(?:<[^>]*>)?\(\s*(?:\n\s*)?['"`]([^'"`]+)['"`]/g
const routes=[]
for(const f of src){const t=fs.readFileSync(f,'utf8');let m;while((m=re.exec(t))){routes.push({file:path.relative(root,f).split(path.sep).join('/'),method:m[1].toUpperCase(),path:m[2],line:t.slice(0,m.index).split('\n').length})}}
// normalise: split on segments; test mentions if any occurrence of the static prefix up to first param + each literal segment sequence appears
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const out=[];let tested=0
for(const r of routes){
  const segs=r.path.split('/').filter(Boolean)
  // regex: literal segments in order, params -> [^/'"`?\s]+ or ${...}
  const rx=new RegExp(segs.map(s=>s.startsWith(':')?"(?:[^/'\"`?\s]+|\$\{[^}]*\})":esc(s)).join('/'))
  let hit=false
  if(segs.length){const g=new RegExp(rx.source,'g');let mm;while((mm=g.exec(corpus))){const w=corpus.slice(Math.max(0,mm.index-140),mm.index+30);if(new RegExp(r.method,'i').test(w)){hit=true;break}}}
  r.tested=!!hit; if(hit)tested++; else out.push(r)
}
fs.writeFileSync(root+'/../audit-2026-11-14/_work/lane09/routes-all.json',JSON.stringify(routes,null,1))
console.log('routes found (static literal registrations):',routes.length,'path-mentioned in tests:',tested,'no textual mention:',out.length)
const by={};for(const r of out){(by[r.file]??=[]).push(r.method+' '+r.path+' @'+r.line)}
for(const [f,l] of Object.entries(by).sort())console.log('\n'+f+' ('+l.length+')\n  '+l.join('\n  '))
