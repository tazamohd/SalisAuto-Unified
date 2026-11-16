import fs from 'node:fs'; import path from 'node:path'
const files=[]; const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name); if(e.isDirectory()){ if(e.name!=='node_modules') walk(p)} else if(/\.test\.tsx?$/.test(e.name)) files.push(p)}}
walk('tests'); walk('src')
const rows=[]
for(const f of files){
  const s=fs.readFileSync(f,'utf8')
  const its=[...s.matchAll(/^\s*(?:it|test)(?:\.each\([^\n]*\))?\(\s*(['"`])/gm)].length
  const expects=(s.match(/\bexpect\(/g)||[]).length
  const snap=(s.match(/toMatchSnapshot|toMatchInlineSnapshot|toMatchFileSnapshot/g)||[]).length
  const weak=(s.match(/toBeDefined\(\)|toBeTruthy\(\)|expect\(true\)|toBeInstanceOf\(Object\)|not\.toThrow\(\)|toBeFalsy\(\)\s*$/gm)||[]).length
  const mocks=(s.match(/vi\.mock\(/g)||[]).length
  const lines=s.split('\n').length
  rows.push({f,its,expects,snap,weak,mocks,lines})
}
const tot=k=>rows.reduce((a,r)=>a+r[k],0)
console.log('files',rows.length,'its',tot('its'),'expects',tot('expects'),'snap',tot('snap'),'weak',tot('weak'),'mocks',tot('mocks'))
console.log('files with 0 expects:',rows.filter(r=>r.expects===0).map(r=>r.f+'('+r.its+')').join(', '))
console.log('files expects<its:',rows.filter(r=>r.expects<r.its).map(r=>`${r.f}[${r.its}/${r.expects}]`).join(', '))
console.log('snap files:',rows.filter(r=>r.snap).map(r=>r.f).join(', '))
console.log('weak top:',rows.filter(r=>r.weak).sort((a,b)=>b.weak-a.weak).slice(0,12).map(r=>`${r.f}:${r.weak}/${r.expects}`).join(', '))
const per=rows.map(r=>({f:r.f,ratio:r.expects/Math.max(1,r.its)})).sort((a,b)=>a.ratio-b.ratio).slice(0,10)
console.log('lowest expects/it:',per.map(p=>p.f+':'+p.ratio.toFixed(2)).join(', '))
console.log('rendered-only: tests whose only matchers are toBeInTheDocument:')
let onlyDoc=0, docOnlyFiles=[]
for(const f of files){const s=fs.readFileSync(f,'utf8'); const m=[...s.matchAll(/\)\.(not\.)?(to[A-Za-z]+)\(/g)].map(x=>x[2]); if(m.length>=3 && m.every(x=>x==='toBeInTheDocument')) docOnlyFiles.push(f)}
console.log(docOnlyFiles.join(', '))
