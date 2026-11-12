import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const repo = path.dirname(root);
const store = path.join(root, 'conductor-state', 'requests.json');
const taskStore = path.join(root, 'conductor-state', 'tasks.json');
const token = crypto.randomBytes(24).toString('hex');
const read = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const git = args => { try { return execFileSync('git', args, {cwd:repo,encoding:'utf8',timeout:5000}).trim(); } catch { return 'Unavailable'; } };
const requests = () => read(store) ?? [];
function save(items, target = store) {
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(target + '.new', JSON.stringify(items, null, 2));
  fs.renameSync(target + '.new', target);
}
function status() {
  const gates = read(path.join(repo,'project-control/RELEASE_GATES.json'));
  const state = read(path.join(root,'conductor-state/state.json')) ?? {};
  const providers=['Codex','Claude','Copilot','GLM','OpenCodeGo','CommandCode','MiniMax','BytePlus','Kimi','Antigravity'];
  state.quotas=Object.fromEntries(providers.map(p=>[p,{usedPercent:null,observedAt:null,evidence:'No current verified reading',...(state.quotas?.[p]??{})}]));
  Object.assign(state.quotas,read(path.join(root,'conductor-state/provider-budgets.json'))??{});
  return {head:git(['rev-parse','--short','HEAD']),branch:git(['branch','--show-current']),dirty:git(['status','--short']),
    gates, state, worktrees:git(['worktree','list','--porcelain']), connections:read(path.join(root,'conductor-state/connections.json'))??{}, tasks:read(taskStore) ?? [], requests:requests(), observedAt:new Date().toISOString(),
    monitorAvailable:fs.existsSync(path.join(root,'mvp-conductor.ps1')),
    keyBytes:fs.existsSync(path.join(repo,'server/d.key')) ? fs.statSync(path.join(repo,'server/d.key')).size : null,
    device:read(path.join(root,'conductor-state/devices.json')),
    integrations:{Sahel:fs.existsSync(path.join(repo,'project/sahel/command-deck.html'))?'Local deck available; activity not independently verified':'Missing local deck',Ruflo:'No available MCP adapter'},workerLaunch:'Disabled pending preflight',certification:'NOT CERTIFIABLE: fresh candidate verification required'};
}
const server = http.createServer(async (req,res) => {
  const respond = (code,data) => { res.writeHead(code, {'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); res.end(JSON.stringify(data)); };
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:"});
    return res.end(fs.readFileSync(path.join(root,'dashboard.html'),'utf8').replace('__TOKEN__',token));
  }
  if (req.method === 'GET' && req.url === '/api/status') return respond(200,status());
  if (req.method === 'GET' && req.url === '/sahel') {
    const deck=path.join(repo,'project/sahel/command-deck.html');
    if(!fs.existsSync(deck))return respond(404,{error:'Sahel deck missing'});
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    return res.end(fs.readFileSync(deck,'utf8'));
  }
  if (req.method === 'POST' && ['/api/requests','/api/tasks','/api/dispatch'].includes(req.url)) {
    if(req.headers['x-control-token'] !== token || (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`)) return respond(403,{error:'Denied'});
    let body='';
    try {
      for await (const chunk of req) { body+=chunk; if(body.length>16000) return respond(413,{error:'Request too large'}); }
      const data=JSON.parse(body);
      if(req.url==='/api/dispatch') {
        const tasks=read(taskStore)??[];
        const eligible=tasks.filter(t=>t.status==='Queued' && (!data.id || t.id===data.id) && (t.dependencies??[]).every(id=>tasks.some(d=>d.id===id && d.status==='Done')));
        if(!eligible.length)return respond(409,{error:'No dependency-ready queued tasks'});
        for(const t of eligible){t.launchRequestedAt=new Date().toISOString();t.launchStatus='BLOCKED: adapter, worktree, ownership, authentication and budget preflight required';}
        save(tasks,taskStore);return respond(200,{ok:true,requested:eligible.length,launched:0,reason:'Worker preflight is not verified'});
      }
      if(req.url==='/api/tasks') {
        if(!['Queued','Running','Needs human','Blocked','Done'].includes(data.status) || !Number.isFinite(Number(data.progress)) || Number(data.progress)<0 || Number(data.progress)>100 || typeof data.title!=='string' || !data.title.trim() || typeof data.model!=='string' || !data.model.trim()) return respond(400,{error:'Valid model, task, status and progress required'});
        if(data.status==='Done' && (typeof data.evidence!=='string'||!data.evidence.trim())) return respond(400,{error:'Done requires an evidence reference; this is not certification'});
        const tasks=read(taskStore)??[];
        const dependencies=String(data.dependencies??'').split(',').map(x=>x.trim()).filter(Boolean);
        if(dependencies.some(id=>id===data.id || !tasks.some(t=>t.id===id)))return respond(400,{error:'Dependencies must be existing task IDs, not this task'});
        let item=data.id ? tasks.find(t=>t.id===data.id) : null;
        if(data.id && !item) return respond(404,{error:'Task not found'});
        if(!item){item={id:crypto.randomUUID(),createdAt:new Date().toISOString()};tasks.push(item)}
        const milestone=String(data.milestone??'Next milestone').slice(0,120);
        if(['Running','Done'].includes(data.status) && dependencies.some(id=>!tasks.some(t=>t.id===id && t.status==='Done')))return respond(409,{error:'Dependencies are not complete'});
        Object.assign(item,{dependencies,milestone,model:data.model.slice(0,80),title:data.title.trim().slice(0,300),module:String(data.module??'').slice(0,120),status:data.status,progress:data.status==='Done'?100:Number(data.progress),evidence:String(data.evidence??'').slice(0,3000),updatedAt:new Date().toISOString(),source:'Local reported update; not independently verified'});
        save(tasks,taskStore);return respond(200,{ok:true});
      }
      const items=requests();
      if(data.action==='reply') {
        const item=items.find(x=>x.id===data.id);
        if(!item || typeof data.reply!=='string' || !data.reply.trim()) return respond(400,{error:'Valid request and reply required'});
        item.reply=data.reply.trim();item.decision=['Approve','Deny','Clarify'].includes(data.decision)?data.decision:'Clarify';item.status='Reply saved locally';item.updatedAt=new Date().toISOString();
      } else {
        if(typeof data.question!=='string'||!data.question.trim()||typeof data.model!=='string'||!data.model.trim()) return respond(400,{error:'Model and question required'});
        if(data.taskId && !(read(taskStore)??[]).some(t=>t.id===data.taskId))return respond(400,{error:'Task ID not found'});
        items.push({id:crypto.randomUUID(),model:data.model.slice(0,80),module:String(data.module??'').slice(0,120),taskId:String(data.taskId??''),kind:['Permission','Verification','Clarification'].includes(data.kind)?data.kind:'Clarification',question:data.question.trim(),status:'Awaiting reply',createdAt:new Date().toISOString()});
      }
      save(items);return respond(200,{ok:true});
    } catch { return respond(400,{error:'Invalid request; no change saved'}); }
  }
  respond(404,{error:'Not found'});
});
server.listen(Number(process.env.PORT||8790),'127.0.0.1',()=>console.log(`Motaz dashboard: http://127.0.0.1:${server.address().port}`));
