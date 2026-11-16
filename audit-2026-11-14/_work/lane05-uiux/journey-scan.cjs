const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../../..');
const reg=require(ROOT+'/project-control/MASTER_REGISTRY.json').entries;
const j=require(ROOT+'/project-control/mvp/MVP_JOURNEY_MANIFEST.json').journeys;
const files=[];(function w(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory())w(p);else if(p.endsWith('.tsx'))files.push(p)}})(ROOT+'/app/src/screens');
const exp=new Map();for(const f of files){const s=fs.readFileSync(f,'utf8');for(const m of s.matchAll(/export (?:default )?function (\w+)/g))if(!exp.has(m[1]))exp.set(m[1],f)}
const byId=new Map();for(const e of reg){byId.set(e.screenId,e);byId.set('D-'+e.name,e)}
for(const x of j){for(const s of x.steps){for(const sid of (s.screens||[])){const e=byId.get(sid);
 if(!e){console.log([x.id,s.id,sid,'NO REGISTRY ENTRY'].join(' | '));continue}
 const comp=e.name.replace(/[-.]/g,'');let f=exp.get(comp)||exp.get(e.name.split('.').pop())||exp.get(comp.replace(/^Customer(App|Portal)/,''));
 const body=f?fs.readFileSync(f,'utf8'):'';const has=re=>re.test(body)?'Y':'-';
 console.log([x.id,s.id,e.name,e.route,e.status,`L:${e.loadingState} E:${e.emptyState} Er:${e.errorState} S:${e.successState}`,'crud:'+JSON.stringify(e.crud).replace(/"/g,''),
  'confirm:'+has(/ConfirmDialog|confirmLabel|Are you sure|confirm\(/i),'toast:'+has(/\bshow\(\s*\{/),'Success:'+has(/SuccessState/),'Empty:'+has(/EmptyState|emptyText|empty=\{/),'form:'+has(/useZodForm|<Field\b|<Form\b/),
  'file:'+(f?path.relative(ROOT,f)+' ('+body.split('\n').length+'L)':'NOT RESOLVED')].join(' | '))}}}
