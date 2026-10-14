#!/usr/bin/env node
// fleet-gui — a local control panel for the fleet. Run it, open the browser, and
// drive everything with buttons instead of typing commands.
//
//   node tools/orchestrator/bin/fleet-gui.mjs        # then open http://localhost:7799
//
// It serves one page and a small JSON API. Reads use the orchestrator modules
// directly (fast); actions shell out to salis-fleet.mjs so there's one source of
// truth for the logic. Localhost only.
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { loadConfig } from '../src/config.mjs'
import { makeStore } from '../src/store/index.mjs'
import { STATUS } from '../src/ledger.mjs'
import { summary as usageSummary } from '../src/usage.mjs'
import { diagnose } from '../src/scheduler.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..', '..', '..')
const CLI = path.join(HERE, 'salis-fleet.mjs')
const PORT = Number(process.env.FLEET_GUI_PORT || 7799)

// Background loops the panel can start/stop (worker run-loops per device, review loop).
const loops = {} // key -> { proc, running, out, startedAt }
function startLoop(key, args) {
  if (loops[key] && loops[key].running) return loops[key]
  const proc = spawn(process.execPath, [CLI, ...args], { cwd: REPO, env: { ...process.env } })
  const rec = { proc, running: true, out: '', startedAt: new Date().toISOString() }
  const cap = (d) => { rec.out = (rec.out + d).slice(-4000) }
  proc.stdout.on('data', cap); proc.stderr.on('data', cap)
  proc.on('close', () => { rec.running = false })
  proc.on('error', (e) => { rec.out += '\n' + e.message; rec.running = false })
  loops[key] = rec
  return rec
}
function stopLoop(key) {
  const rec = loops[key]
  if (rec && rec.running) { try { rec.proc.kill() } catch {} ; rec.running = false }
}
function loopStatus() {
  const s = {}
  for (const [k, v] of Object.entries(loops)) s[k] = !!v.running
  return s
}

function send(res, code, type, body) { res.writeHead(code, { 'content-type': type }); res.end(body) }
function json(res, code, obj) { send(res, code, 'application/json', JSON.stringify(obj)) }

async function readBody(req) {
  const chunks = []
  for await (const c of req) chunks.push(c)
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') } catch { return {} }
}

// Build the live state the page renders.
async function getState() {
  const cfg = loadConfig()
  const store = makeStore(cfg)
  const l = await store.read()
  const now = new Date()
  const counts = {}
  for (const t of l.tasks) counts[t.status] = (counts[t.status] || 0) + 1
  return {
    store: cfg.store.active, permissions: cfg.permissions.mode,
    agents: cfg.agents.map((a) => ({ id: a.id, kind: a.kind })),
    devices: cfg.devices.map((d) => ({ id: d.id, agents: d.agents, reviewers: d.reviewers || [], max: d.maxConcurrent })),
    counts,
    lanes: cfg.devices.map((d) => ({
      id: d.id,
      active: l.tasks.filter((t) => t.device === d.id && [STATUS.ASSIGNED, STATUS.IN_PROGRESS].includes(t.status)).map((t) => ({ id: t.id, agent: t.agent, status: t.status })),
      max: d.maxConcurrent,
    })),
    budgets: cfg.agents.map((a) => usageSummary(l.usage, a, now)),
    tasks: l.tasks.map((t) => ({ id: t.id, title: t.title, status: t.status, agent: t.agent, device: t.device, pr: t.pr || null, notes: t.review?.notes || [] })),
    humanQueue: l.humanQueue.filter((q) => q.status === 'open'),
    waiting: l.tasks.filter((t) => [STATUS.READY, STATUS.CHANGES_REQUESTED].includes(t.status)).map((t) => ({ id: t.id, title: t.title, reason: diagnose(cfg, l, t, now) })),
    events: l.events.slice(-25).reverse(),
    workerIds: cfg.workers.map((a) => a.id),
    loops: loopStatus(),
  }
}

// Run a fleet CLI command; return its combined output.
function runCli(args) {
  return new Promise((resolve) => {
    const env = { ...process.env }
    const p = spawn(process.execPath, [CLI, ...args], { cwd: path.resolve(HERE, '..', '..', '..'), env })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (code) => resolve({ code, out }))
    p.on('error', (e) => resolve({ code: -1, out: e.message }))
  })
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0]
  try {
    if (req.method === 'GET' && url === '/') return send(res, 200, 'text/html; charset=utf-8', PAGE)
    if (req.method === 'GET' && url === '/api/state') return json(res, 200, await getState())
    if (req.method === 'POST' && url === '/api/action') {
      const { args } = await readBody(req)
      if (!Array.isArray(args) || !args.length) return json(res, 400, { error: 'args required' })
      // Only allow known subcommands.
      const allowed = ['status', 'plan', 'ready', 'assign', 'run', 'review', 'tick', 'ask', 'answer', 'submit', 'recheck', 'why', 'dashboard']
      if (!allowed.includes(args[0])) return json(res, 400, { error: `command "${args[0]}" not allowed` })
      const r = await runCli(args)
      return json(res, 200, r)
    }
    if (req.method === 'POST' && url === '/api/loop') {
      const { action, key, args } = await readBody(req)
      if (action === 'start') {
        if (!Array.isArray(args) || !['run', 'review'].includes(args[0])) return json(res, 400, { error: 'bad loop args' })
        startLoop(key, args)
      } else if (action === 'stop') {
        stopLoop(key)
      }
      return json(res, 200, { loops: loopStatus() })
    }
    send(res, 404, 'text/plain', 'not found')
  } catch (e) { json(res, 500, { error: e.message }) }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  🪖  SALIS ARMY control panel → http://localhost:${PORT}\n  (leave this window open; press Ctrl+C to stop)\n`)
})

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SALIS ARMY</title>
<style>
:root{--bg:#0e1116;--panel:#171c24;--p2:#1e252f;--bd:#2a333f;--tx:#e6edf3;--mut:#8b98a9;--ac:#4f9cf9;--good:#3fb950;--warn:#d29922;--bad:#f85149;--chip:#263040}
@media(prefers-color-scheme:light){:root:not([data-theme=dark]){--bg:#f6f8fa;--panel:#fff;--p2:#f0f3f6;--bd:#d8dee4;--tx:#1f2328;--mut:#636c76;--ac:#0969da;--good:#1a7f37;--warn:#9a6700;--bad:#cf222e;--chip:#eaeef2}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:14px/1.5 system-ui,Segoe UI,Roboto,sans-serif}
header{padding:14px 18px;border-bottom:1px solid var(--bd);display:flex;gap:14px;align-items:center;flex-wrap:wrap;position:sticky;top:0;background:var(--bg);z-index:5}
header h1{font-size:17px;margin:0}.meta{color:var(--mut);font-size:12px}
.wrap{max-width:1150px;margin:0 auto;padding:16px 18px}
.panel{background:var(--panel);border:1px solid var(--bd);border-radius:10px;padding:14px;margin-bottom:14px}
.panel h2{font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:var(--mut);margin:0 0 10px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
button{background:var(--ac);color:#fff;border:0;border-radius:7px;padding:8px 13px;font-size:13px;font-weight:600;cursor:pointer}
button.sec{background:var(--chip);color:var(--tx);border:1px solid var(--bd)}
button:active{transform:translateY(1px)}button:disabled{opacity:.5;cursor:default}
input,select{background:var(--p2);color:var(--tx);border:1px solid var(--bd);border-radius:7px;padding:7px 9px;font-size:13px}
.kpi{display:inline-block;background:var(--p2);border:1px solid var(--bd);border-radius:8px;padding:6px 11px;margin:2px}
.kpi b{font-size:18px;display:block}.kpi span{color:var(--mut);font-size:11px;text-transform:uppercase}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.bar{height:8px;border-radius:6px;background:var(--p2);border:1px solid var(--bd);overflow:hidden}.bar>i{display:block;height:100%;background:var(--good)}.bar.w>i{background:var(--warn)}.bar.b>i{background:var(--bad)}
table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{text-align:left;padding:6px 7px;border-bottom:1px solid var(--bd);vertical-align:top}
th{color:var(--mut);font-size:11px;text-transform:uppercase}
.st{font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid var(--bd)}
.st.pushed,.st.done,.st.approved{color:var(--good)}.st.changes_requested,.st.blocked,.st.needs_human{color:var(--bad)}.st.needs_review,.st.in_review,.st.ready{color:var(--ac)}.st.assigned,.st.in_progress,.st.awaiting_exec{color:var(--warn)}.st.backlog{color:var(--mut)}
.q{background:var(--p2);border:1px solid var(--bad);border-radius:8px;padding:9px;margin-bottom:8px}
#out{white-space:pre-wrap;font-family:ui-monospace,Menlo,monospace;font-size:12px;background:#000;color:#b9f;border-radius:8px;padding:10px;max-height:240px;overflow:auto;display:none}
.muted{color:var(--mut)}.sp{display:inline-block;width:12px;height:12px;border:2px solid var(--mut);border-top-color:var(--ac);border-radius:50%;animation:s .7s linear infinite;vertical-align:-2px}@keyframes s{to{transform:rotate(360deg)}}
small.err{color:var(--bad)}
</style></head><body>
<header><h1>🪖 SALIS ARMY</h1><span class="meta">store <b id="store">…</b> · perms <b id="perm">…</b> · <span id="when"></span></span><span id="busy"></span></header>
<div class="wrap">
 <div class="panel"><div class="kpis" id="kpis"></div></div>
 <div class="panel"><h2>Do</h2>
   <div class="row" style="margin-bottom:8px">
     <button onclick="act(['plan','tools/orchestrator/sprints/sprint-0.json'])">Load sprint-0</button>
     <button onclick="act(['ready','all'])">Ready all</button>
     <button onclick="act(['assign'])">Assign</button>
     <select id="dev"></select>
     <button onclick="runDev()">Run once (device)</button>
     <button onclick="act(['review','--once'])">Review once</button>
     <button class="sec" onclick="load()">Refresh</button>
   </div>
   <div class="row">
     <input id="atitle" placeholder="New task title…" style="flex:1;min-width:200px">
     <input id="acaps" placeholder="caps e.g. frontend,docs" style="width:170px">
     <button class="sec" onclick="addTask()">Add task</button>
   </div>
 </div>
 <div class="panel"><h2>Autopilot — run on their own</h2>
   <div class="row" id="loops"></div>
   <div class="muted" style="font-size:11.5px;margin-top:6px">Start a device loop and it keeps claiming &amp; doing that device's tasks on its own. The review loop keeps landing finished work. Toggles stay on until you stop them (or close this window).</div>
 </div>
 <pre id="out"></pre>
 <div class="grid">
   <div class="panel"><h2>Device lanes</h2><div id="lanes"></div></div>
   <div class="panel"><h2>Subscription budgets</h2><div id="buds"></div></div>
   <div class="panel"><h2>Needs you</h2><div id="queue"></div></div>
 </div>
 <div class="panel"><h2>Tasks</h2><div id="tasks"></div></div>
 <div class="panel"><h2>Activity</h2><div id="events" class="muted"></div></div>
</div>
<script>
const $=id=>document.getElementById(id);const esc=s=>String(s==null?'':s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))
let WORKERS=[]
async function load(){
 try{const d=await (await fetch('/api/state')).json();render(d)}catch(e){$('when').innerHTML='<small class=err>server not reachable</small>'}
}
function render(d){
 WORKERS=d.workerIds||[]
 $('store').textContent=d.store;$('perm').textContent=d.permissions;$('when').textContent=new Date().toLocaleTimeString()
 $('kpis').innerHTML=Object.entries(d.counts).map(([k,v])=>'<span class=kpi><b>'+v+'</b><span>'+esc(k)+'</span></span>').join('')||'<span class=muted>no tasks yet — click “Load sprint-0”.</span>'
 $('dev').innerHTML=d.devices.map(x=>'<option>'+esc(x.id)+'</option>').join('')
 const lp=d.loops||{};window._loops=lp;const btn=(key,label,args)=>{const on=lp[key];return '<button class="'+(on?'':'sec')+'" onclick=\\'toggleLoop("'+key+'",'+JSON.stringify(args)+')\\'>'+(on?'■ Stop ':'▶ Start ')+esc(label)+(on?' <span class=sp></span>':'')+'</button>'}
 $('loops').innerHTML=d.devices.map(x=>btn('run:'+x.id,x.id+' worker',['run','--loop','--device',x.id])).join('')+btn('review','review gate',['review','--loop'])
 $('lanes').innerHTML=d.lanes.map(l=>'<div style="margin-bottom:8px"><b>'+esc(l.id)+'</b> <span class=muted>'+l.active.length+'/'+l.max+'</span><br>'+(l.active.map(t=>'<span class=st>'+esc(t.agent)+' · '+esc(t.id)+'</span>').join(' ')||'<span class=muted>idle</span>')+'</div>').join('')
 $('buds').innerHTML=d.budgets.map(b=>{const c=b.pct>=90?'b':b.pct>=70?'w':'';return '<div style="margin-bottom:9px"><div class=row style="justify-content:space-between"><span>'+esc(b.label)+'</span><span>'+b.pct+'%</span></div><div class="bar '+c+'"><i style="width:'+Math.min(100,b.pct)+'%"></i></div><div class="muted" style="font-size:11px">'+b.tokens.toLocaleString()+'/'+b.tokenBudget.toLocaleString()+' tok · resets '+new Date(b.resetsAt).toLocaleTimeString()+'</div></div>'}).join('')
 $('queue').innerHTML=d.humanQueue.length?d.humanQueue.map(q=>'<div class=q><div class=muted style="font-size:11px">'+esc(q.kind)+' · '+esc(q.taskId||'')+'</div><div>'+esc(q.text)+'</div><div class=row style="margin-top:6px"><input id="ans_'+q.id+'" placeholder="your answer" style="flex:1"><button class=sec onclick="answer(\\''+q.id+'\\')">Answer</button></div></div>').join(''):'<span class=muted>nothing waiting 🎉</span>'
 const agOpts=WORKERS.map(a=>'<option>'+esc(a)+'</option>').join('')
 $('tasks').innerHTML=d.tasks.length?'<table><tr><th>id</th><th>title</th><th>status</th><th>who</th><th>actions</th></tr>'+d.tasks.map(t=>'<tr><td>'+esc(t.id)+'</td><td>'+esc(t.title)+(t.notes&&t.notes.length?'<br><small class=muted>'+esc(t.notes.join(' | '))+'</small>':'')+(t.pr?' <a href="'+esc(t.pr)+'">PR</a>':'')+'</td><td><span class="st '+t.status+'">'+esc(t.status)+'</span></td><td class=muted>'+esc(t.agent||'')+(t.device?'@'+esc(t.device):'')+'</td><td class=row><button class=sec onclick="act([\\'ready\\',\\''+t.id+'\\'])">ready</button><button class=sec onclick="act([\\'recheck\\',\\''+t.id+'\\'])">recheck</button><button class=sec onclick="act([\\'why\\',\\''+t.id+'\\'])">why</button><select id="ag_'+t.id+'">'+agOpts+'</select><button class=sec onclick="pin(\\''+t.id+'\\')">assign→</button></td></tr>').join('')+'</table>':'<span class=muted>no tasks</span>'
 $('events').innerHTML=d.events.map(e=>new Date(e.at).toLocaleTimeString()+' · <b>'+esc(e.kind)+'</b> '+esc(e.taskId||'')+' '+esc(e.agent||e.by||'')).join('<br>')||'no activity'
}
let busy=false
async function act(args){
 if(busy)return;busy=true;$('busy').innerHTML='<span class=sp></span> running…';$('out').style.display='block';$('out').textContent='$ fleet '+args.join(' ')+'\\n…'
 try{const r=await (await fetch('/api/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({args})})).json()
  $('out').textContent='$ fleet '+args.join(' ')+'\\n'+(r.out||r.error||'(done)')}
 catch(e){$('out').textContent='error: '+e.message}
 busy=false;$('busy').innerHTML='';load()
}
function runDev(){act(['run','--once','--device',$('dev').value])}
async function toggleLoop(key,args){const on=(window._loops||{})[key];await fetch('/api/loop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:on?'stop':'start',key,args})});load()}
function answer(id){const v=$('ans_'+id).value;if(v)act(['answer',id,v])}
function pin(id){act(['assign','--task',id,'--agent',$('ag_'+id).value])}
function addTask(){const t=$('atitle').value;if(!t)return;const c=$('acaps').value;const a=['add','--title',t];if(c)a.push('--caps',c);$('atitle').value='';act(a)}
load();setInterval(()=>{if(!busy)load()},5000)
</script></body></html>`
