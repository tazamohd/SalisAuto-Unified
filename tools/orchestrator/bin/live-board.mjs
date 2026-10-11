#!/usr/bin/env node
// SALIS ARMY — live progress board + roadmap.
//
// A single-file web dashboard with two tabs:
//   • Live Board — KPIs, pipeline, per-device lanes, budgets, human queue, feed
//   • Roadmap    — the master plan: sprints as milestones, every task's status /
//                  stage / what's next, assigned model, token estimate, and an
//                  overall remaining-work estimate.
// Reads the shared ledger (and the sprint files) and auto-refreshes. Run on the
// machine that can read the store (HP for the git backend). Read-only.
//
//   node tools/orchestrator/bin/live-board.mjs        # http://localhost:7800
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadConfig } from '../src/config.mjs'
import { makeStore } from '../src/store/index.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SPRINTS = path.join(HERE, '..', 'sprints')
const cfg = loadConfig()
const store = makeStore(cfg)
const PORT = Number(process.env.FLEET_BOARD_PORT || 7800)
const ORDER = ['backlog', 'ready', 'assigned', 'in_progress', 'needs_review', 'in_review', 'changes_requested', 'approved', 'pushed', 'blocked', 'awaiting_exec', 'done']
const DONE = ['pushed', 'approved', 'done']

const STAGE = { planned: 'Planned', backlog: 'Backlog', ready: 'Queued', assigned: 'Assigned', in_progress: 'Coding', needs_review: 'In review', in_review: 'In review', changes_requested: 'Rework', approved: 'Approved', pushed: 'Shipped', blocked: 'Blocked', awaiting_exec: 'Queued (manual)', done: 'Done' }
const NEXT = { planned: 'load into backlog', backlog: 'mark ready', ready: 'waiting for a free lane', assigned: 'worker starts it', in_progress: 'worker writing code → review', needs_review: 'Claude review → commit + push', in_review: 'reviewer deciding', changes_requested: 're-worked by a lane', approved: 'push the branch', pushed: 'open/merge the PR', blocked: 'resolve blocker', awaiting_exec: 'run in the app, then submit', done: '—' }
const sizeOf = (t) => (t <= 150000 ? 'S' : t <= 350000 ? 'M' : 'L')
const rank = (n) => /certify/.test(n) ? 1 : /blocker/.test(n) ? 2 : /decision/.test(n) ? 3 : /customer/.test(n) ? 4 : /polish/.test(n) ? 5 : /owner/.test(n) ? 6 : 9

async function readAll() {
  const l = await store.read()
  const tasks = l.tasks || []
  const statusOf = Object.fromEntries(tasks.map((t) => [t.id, t.status]))

  // ---- live state ----
  const counts = {}
  for (const t of tasks) counts[t.status] = (counts[t.status] || 0) + 1
  const lanes = cfg.devices.map((d) => ({
    id: d.id, cap: d.maxConcurrent ?? cfg.scheduler.maxTasksPerDevice, agents: d.agents || [],
    running: tasks.filter((t) => t.device === d.id && ['assigned', 'in_progress'].includes(t.status)).map((t) => ({ id: t.id, agent: t.agent, status: t.status })),
  }))
  const budgets = cfg.workers.concat(cfg.reviewers).map((a) => {
    const u = l.usage?.[a.id] || {}; const budget = a.limits?.tokenBudget || 0
    return { id: a.id, tokens: u.tokens || 0, budget, pct: budget ? Math.round(100 * (u.tokens || 0) / budget) : 0, requests: u.requests || 0, blocked: !!u.blockedUntil }
  })
  const queue = (l.humanQueue || []).filter((q) => !q.answer && q.status !== 'answered').map((q) => ({ id: q.id, taskId: q.taskId, kind: q.kind, text: (q.question || q.text || '').slice(0, 140) }))
  const events = (l.events || []).filter((e) => !['planned', 'added'].includes(e.kind)).slice(-25).reverse().map((e) => ({ at: e.at, kind: e.kind, taskId: e.taskId || '', who: e.agent || e.by || e.device || '', summary: (e.summary || '').slice(0, 120) }))
  const board = {}; for (const s of ORDER) board[s] = tasks.filter((t) => t.status === s).map((t) => ({ id: t.id, title: t.title, agent: t.agent, device: t.device }))

  // ---- roadmap (sprint files + live status) ----
  let sprints = []
  try {
    sprints = fs.readdirSync(SPRINTS).filter((f) => /^sprint-.*\.json$/.test(f)).map((f) => {
      const j = JSON.parse(fs.readFileSync(path.join(SPRINTS, f), 'utf8'))
      const sTasks = (j.tasks || []).map((t) => {
        const st = statusOf[t.id] || 'planned'
        return { id: t.id, title: t.title, status: st, stage: STAGE[st] || st, next: NEXT[st] || '', model: t.preferredAgent || '(auto)', tokens: t.estimatedTokens || 150000, size: sizeOf(t.estimatedTokens || 150000), caps: (t.capabilities || []).join(', '), deps: (t.dependsOn || []).join(', ') }
      })
      return { file: f, name: j.sprint || f, goal: (j._comment || '').split('.')[0], rank: rank(f), done: sTasks.filter((t) => DONE.includes(t.status)).length, total: sTasks.length, tasks: sTasks }
    }).sort((a, b) => a.rank - b.rank)
  } catch {}
  const all = sprints.flatMap((s) => s.tasks)
  const remaining = all.filter((t) => !DONE.includes(t.status))
  const estTokens = remaining.reduce((a, t) => a + t.tokens, 0)
  const modelMix = {}; for (const t of remaining) modelMix[t.model] = (modelMix[t.model] || 0) + 1
  const summary = { total: all.length, done: all.length - remaining.length, remaining: remaining.length, estTokens, estSizeL: remaining.filter((t) => t.size === 'L').length, modelMix }

  return { now: new Date().toISOString(), total: tasks.length, counts, lanes, budgets, queue, events, board, roadmap: { sprints, summary } }
}

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SALIS ARMY — Board</title><style>
:root{--bg:#0b1020;--card:#151c33;--card2:#1b2342;--ink:#e8ecf7;--mut:#8b96b5;--line:#2a3457;--blue:#3b82f6;--green:#22c55e;--greenbg:#14321f;--yel:#eab308;--yelbg:#332a0c;--red:#ef4444;--redbg:#3a1515;--orange:#f59e0b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,Segoe UI,Arial}
header{position:sticky;top:0;z-index:5;background:#0b1020ee;backdrop-filter:blur(6px);border-bottom:1px solid var(--line);padding:10px 18px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
h1{font-size:16px;margin:0;letter-spacing:.5px}.dot{width:8px;height:8px;border-radius:50%;background:var(--green);display:inline-block;margin-right:6px;animation:p 1.6s infinite}@keyframes p{50%{opacity:.3}}
.mut{color:var(--mut)}.wrap{padding:16px 18px;max-width:1500px;margin:0 auto}
.tabs{display:flex;gap:6px;margin-left:8px}.tab{background:var(--card);border:1px solid var(--line);color:var(--mut);border-radius:9px;padding:6px 14px;cursor:pointer;font-size:13px}
.tab.on{background:var(--blue);color:#fff;border-color:var(--blue)}
.kpi{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:6px}.pill{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px;min-width:92px}.pill b{font-size:20px;display:block}.pill span{color:var(--mut);font-size:11px;text-transform:uppercase;letter-spacing:.5px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.col{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px;min-height:60px}.col h3{margin:0 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:var(--mut);display:flex;justify-content:space-between}
.t{background:var(--card2);border:1px solid var(--line);border-radius:8px;padding:7px 9px;margin-bottom:7px}.t b{font-size:12px}.t .m{color:var(--mut);font-size:11px;margin-top:2px}
.sec{margin-top:20px}.sec h2{font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:var(--mut);margin:0 0 10px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.lane{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}.lane h4{margin:0 0 8px;font-size:13px}.run{display:flex;gap:6px;flex-wrap:wrap}
.chip{background:var(--card2);border:1px solid var(--line);border-radius:999px;padding:3px 9px;font-size:11px}.chip.ip{border-color:var(--blue);color:#bcd2ff}.chip.as{border-color:var(--orange);color:#ffd79a}
.bar{height:7px;background:#0d1326;border-radius:6px;overflow:hidden;margin-top:5px}.bar i{display:block;height:100%}
.b{font-size:12px;display:flex;justify-content:space-between;margin-top:8px}
.ev{font-size:12px;border-bottom:1px solid var(--line);padding:6px 0;display:grid;grid-template-columns:72px 128px 1fr;gap:8px;align-items:baseline}
.q{background:var(--yelbg);border:1px solid var(--yel);border-radius:8px;padding:8px 10px;margin-bottom:8px;font-size:12px}
.badge{font-size:10px;padding:1px 6px;border-radius:6px;border:1px solid var(--line)}
.pushed,.approved,.done{background:var(--greenbg);border-color:var(--green)}.needs_review,.in_review{background:var(--yelbg);border-color:var(--yel)}.changes_requested,.blocked{background:var(--redbg);border-color:var(--red)}.assigned,.in_progress{background:#10203a;border-color:var(--blue)}
kbd{background:#0d1326;border:1px solid var(--line);border-radius:4px;padding:1px 5px;font-size:11px}
/* roadmap */
.track{display:flex;gap:8px;overflow-x:auto;padding:4px 0 10px}
.ms{min-width:190px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px;position:relative;flex:1}
.ms h4{margin:0 0 2px;font-size:13px}.ms .g{color:var(--mut);font-size:11px;min-height:30px}
.ms .pct{font-size:22px;font-weight:700;margin-top:6px}.ms.doneall{border-color:var(--green)}
.msbar{height:6px;background:#0d1326;border-radius:6px;overflow:hidden;margin-top:6px}.msbar i{display:block;height:100%;background:var(--green)}
.sp{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:12px}
.sp h3{margin:0 0 2px;font-size:14px;display:flex;justify-content:space-between;align-items:center}
table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--mut);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.4px}
td .tid{font-weight:700}.sz{font-weight:700;border:1px solid var(--line);border-radius:5px;padding:0 6px;font-size:11px}
.hide{display:none}
</style></head><body>
<header><h1>🎖️ SALIS ARMY</h1>
<div class="tabs"><div class="tab on" data-t="live" onclick="go('live')">Live Board</div><div class="tab" data-t="road" onclick="go('road')">Roadmap</div></div>
<span class="mut" style="margin-left:auto"><span class="dot"></span><span id="when">connecting…</span> · <kbd>5s</kbd></span></header>
<div class="wrap">
 <div id="live">
  <div class="kpi" id="kpi"></div>
  <div class="sec"><h2>Pipeline</h2><div class="grid" id="board"></div></div>
  <div class="sec"><h2>Lanes (live)</h2><div class="cards" id="lanes"></div></div>
  <div class="sec"><h2>Subscription budgets</h2><div class="cards" id="budgets"></div></div>
  <div class="sec" id="qsec" style="display:none"><h2>Human queue — needs your answer</h2><div id="queue"></div></div>
  <div class="sec"><h2>Recent activity</h2><div id="events"></div></div>
 </div>
 <div id="road" class="hide">
  <div class="kpi" id="rsum"></div>
  <div class="sec"><h2>Roadmap — milestones</h2><div class="track" id="track"></div></div>
  <div class="sec"><h2>Sprints &amp; tasks</h2><div id="sprints"></div></div>
 </div>
</div>
<script>
const SHOW=['ready','assigned','in_progress','needs_review','in_review','changes_requested','approved','pushed','blocked'];
const esc=s=>(s||'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const hhmm=x=>{try{return new Date(x).toLocaleTimeString()}catch{return''}};
const kfmt=n=>n>=1000?Math.round(n/1000)+'k':n;
function go(t){document.querySelectorAll('.tab').forEach(e=>e.classList.toggle('on',e.dataset.t===t));
 document.getElementById('live').classList.toggle('hide',t!=='live');document.getElementById('road').classList.toggle('hide',t!=='road');}
async function tick(){
 try{const r=await fetch('/api/state');const s=await r.json();
  document.getElementById('when').textContent='updated '+hhmm(s.now)+' · '+s.total+' tasks';
  // live
  const order=['pushed','needs_review','in_progress','assigned','ready','changes_requested','blocked'];
  document.getElementById('kpi').innerHTML=order.filter(k=>s.counts[k]).map(k=>'<div class="pill"><b>'+s.counts[k]+'</b><span>'+k.replace(/_/g,' ')+'</span></div>').join('')||'<span class=mut>no tasks</span>';
  document.getElementById('board').innerHTML=SHOW.map(st=>{const a=s.board[st]||[];if(!a.length&&!['ready','assigned','needs_review','pushed'].includes(st))return'';
   return '<div class="col"><h3><span>'+st.replace(/_/g,' ')+'</span><span>'+a.length+'</span></h3>'+a.map(t=>'<div class="t"><b>'+esc(t.id)+'</b><div class="m">'+esc((t.title||'').slice(0,60))+(t.agent?(' · '+t.agent+'@'+(t.device||'')):'')+'</div></div>').join('')+'</div>';}).join('');
  document.getElementById('lanes').innerHTML=s.lanes.map(d=>'<div class="lane"><h4>'+d.id+' <span class=mut>'+d.running.length+'/'+d.cap+' · '+d.agents.join(', ')+'</span></h4><div class="run">'+(d.running.map(x=>'<span class="chip '+(x.status==='in_progress'?'ip':'as')+'">'+esc(x.agent)+' · '+esc(x.id)+'</span>').join('')||'<span class=mut>idle</span>')+'</div></div>').join('');
  document.getElementById('budgets').innerHTML=s.budgets.map(b=>'<div class="lane"><div class="b"><b>'+b.id+(b.blocked?' 🚫':'')+'</b><span class=mut>'+b.pct+'% · '+b.requests+' req</span></div><div class="bar"><i style="width:'+Math.min(100,b.pct)+'%;background:'+(b.pct>90?'#ef4444':b.pct>60?'#eab308':'#3b82f6')+'"></i></div><div class=mut style="font-size:11px;margin-top:4px">'+kfmt(b.tokens)+' / '+kfmt(b.budget)+' tok</div></div>').join('');
  const q=s.queue||[];document.getElementById('qsec').style.display=q.length?'block':'none';
  document.getElementById('queue').innerHTML=q.map(x=>'<div class="q"><b>'+esc(x.taskId)+'</b> ['+esc(x.kind)+'] <span class=mut>'+esc(x.id)+'</span><br>'+esc(x.text)+'</div>').join('');
  document.getElementById('events').innerHTML=s.events.map(e=>'<div class="ev"><span class=mut>'+hhmm(e.at)+'</span><span><span class="badge '+e.kind+'">'+e.kind.replace(/_/g,' ')+'</span></span><span>'+esc(e.taskId)+(e.who?(' · '+esc(e.who)):'')+(e.summary?(' — '+esc(e.summary)):'')+'</span></div>').join('');
  // roadmap
  const rm=s.roadmap, sm=rm.summary;
  document.getElementById('rsum').innerHTML=
   '<div class="pill"><b>'+sm.done+'/'+sm.total+'</b><span>tasks shipped</span></div>'+
   '<div class="pill"><b>'+sm.remaining+'</b><span>remaining</span></div>'+
   '<div class="pill"><b>'+kfmt(sm.estTokens)+'</b><span>est tokens left</span></div>'+
   '<div class="pill"><b>'+sm.estSizeL+'</b><span>large tasks left</span></div>';
  document.getElementById('track').innerHTML=rm.sprints.map(sp=>{const pct=sp.total?Math.round(100*sp.done/sp.total):0;
   return '<div class="ms'+(pct===100?' doneall':'')+'"><h4>'+esc(sp.name)+'</h4><div class="g">'+esc(sp.goal||'')+'</div><div class="pct">'+pct+'%</div><div class=mut style="font-size:11px">'+sp.done+'/'+sp.total+' tasks</div><div class="msbar"><i style="width:'+pct+'%"></i></div></div>';}).join('');
  document.getElementById('sprints').innerHTML=rm.sprints.map(sp=>{const pct=sp.total?Math.round(100*sp.done/sp.total):0;
   return '<div class="sp"><h3><span>'+esc(sp.name)+'</span><span class=mut style="font-size:12px;font-weight:400">'+sp.done+'/'+sp.total+' · '+pct+'%</span></h3><div class=mut style="font-size:12px">'+esc(sp.goal||'')+'</div>'+
    '<table><tr><th>Task</th><th>Stage</th><th>What\\'s next</th><th>Model</th><th>Size</th><th>Est tok</th></tr>'+
    sp.tasks.map(t=>'<tr><td><span class="tid">'+esc(t.id)+'</span><div class=mut>'+esc((t.title||'').slice(0,54))+'</div></td>'+
     '<td><span class="badge '+t.status+'">'+esc(t.stage)+'</span></td><td class=mut>'+esc(t.next)+(t.deps?(' <span style="color:#f59e0b">(after '+esc(t.deps)+')</span>'):'')+'</td>'+
     '<td>'+esc(t.model)+'</td><td><span class="sz">'+t.size+'</span></td><td class=mut>'+kfmt(t.tokens)+'</td></tr>').join('')+'</table></div>';}).join('');
 }catch(e){document.getElementById('when').textContent='error: '+e.message}
}
tick();setInterval(tick,5000);
</script></body></html>`

http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/state')) {
    try { const s = await readAll(); res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(s)) }
    catch (e) { res.writeHead(500, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: e.message })) }
    return
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(PAGE)
}).listen(PORT, () => console.log(`SALIS ARMY board → http://localhost:${PORT}  (Live Board + Roadmap tabs; refresh 5s)`))
