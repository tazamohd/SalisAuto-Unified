import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'
const root = process.cwd()
const files = readFileSync('audit-2026-11-14/_work/lane10/lstree.txt','utf8').split('\n').map(l=>l.split('\t')[1]).filter(p=>p&&p.startsWith('docs/')&&p.endsWith('.md')&&!p.startsWith('docs/_WRITING'))
const links=[]
for (const f of files){ let t; try{t=readFileSync(f,'utf8')}catch{continue}
  t=t.replace(/```[\s\S]*?```/g,'')
  const re=/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g; let m
  while((m=re.exec(t))){ let u=m[1]; if(/^(https?:|mailto:|#|tel:|data:)/.test(u)) continue; u=u.split('#')[0]; if(!u) continue; try{u=decodeURIComponent(u)}catch{}; links.push([f,u]) } }
console.log('files',files.length,'relative links',links.length)
const step=Math.max(1,Math.floor(links.length/200)); const sample=[]; for(let i=0;i<links.length&&sample.length<200;i+=step) sample.push(links[i])
let bad=[]; for(const [f,u] of sample){ const p=u.startsWith('/')?join(root,u):resolve(dirname(f),u); if(!existsSync(p)) bad.push(f+' -> '+u) }
console.log('sample',sample.length,'broken',bad.length); bad.slice(0,25).forEach(b=>console.log('  ',b))
let all=0, allbad={}; for(const [f,u] of links){ const p=u.startsWith('/')?join(root,u):resolve(dirname(f),u); if(!existsSync(p)){all++; const k=f.split('/').slice(0,2).join('/'); allbad[k]=(allbad[k]||0)+1} }
console.log('ALL links broken',all,'of',links.length); console.log(JSON.stringify(Object.entries(allbad).sort((a,b)=>b[1]-a[1]).slice(0,12)))
