#!/usr/bin/env node
// SALIS ARMY — live progress board.
//
// A single-file web dashboard that reads the shared fleet ledger and
// auto-refreshes, so you can watch tasks flow across both machines and every
// lane in real time. Run it on the machine that can read the store (HP for the
// git backend — it pulls the latest from both laptops on each refresh).
//
//   node tools/orchestrator/bin/live-board.mjs           # http://localhost:7800
//   FLEET_BOARD_PORT=9000 node ...bin/live-board.mjs     # custom port
//
// Read-only: it never writes, assigns, or runs anything — just shows state.
import http from 'node:http'
import { loadConfig } from '../src/config.mjs'
import { makeStore } from '../src/store/index.mjs'

const cfg = loadConfig()
const store = makeStore(cfg)
const PORT = Number(process.env.FLEET_BOARD_PORT || 7800)

const ORDER = ['backlog', 'ready', 'assigned', 'in_progress', 'needs_review', 'in_review', 'changes_requested', 'approved', 'pushed', 'blocked', 'awaiting_exec', 'done']

async function state() {
  const l = await store.read()
  const tasks = l.tasks || []
  const counts = {}
  for (const t of tasks) counts[t.status] = (counts[t.status] || 0) + 1

  const lanes = cfg.devices.map((d) => ({
    id: d.id,
    cap: d.maxConcurrent ?? cfg.scheduler.maxTasksPerDevice,
    agents: d.agents || [],
    running: tasks
      .filter((t) => t.device === d.id && ['assigned', 'in_progress'].includes(t.status))
      .map((t) => ({ id: t.id, agent: t.agent, status: t.status })),
  }))

  const budgets = cfg.workers.concat(cfg.reviewers).map((a) => {
    const u = l.usage?.[a.id] || {}
    const budget = a.limits?.tokenBudget || 0
    return { id: a.id, tokens: u.tokens || 0, budget, pct: budget ? Math.round(100 * (u.tokens || 0) / budget) : 0, requests: u.requests || 0, blocked: !!u.blockedUntil }
  })

  const queue = (l.humanQueue || []).filter((q) => !q.answer && q.status !== 'answered')
    .map((q) => ({ id: q.id, taskId: q.taskId, kind: q.kind, text: (q.question || q.text || '').slice(0, 140) }))

  const events = (l.events || []).filter((e) => !['planned', 'added'].includes(e.kind)).slice(-25).reverse()
    .map((e) => ({ at: e.at, kind: e.kind, taskId: e.taskId || '', who: e.agent || e.by || e.device || '', summary: (e.summary || '').slice(0, 120) }))

  const board = {}
  for (const s of ORDER) board[s] = tasks.filter((t) => t.status === s).map((t) => ({ id: t.id, title: t.title, agent: t.agent, device: t.device }))

  return { now: new Date().toISOString(), total: tasks.length, counts, lanes, budgets, queue, events, board }
}

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SALIS ARMY — Live Board</title><style>
:root{--bg:#0b1020;--card:#151c33;--card2:#1b2342;--ink:#e8ecf7;--mut:#8b96b5;--line:#2a3457;--orange:#f59e0b;--blue:#3b82f6;
--green:#22c55e;--greenbg:#14321f;--yel:#eab308;--yelbg:#332a0c;--red:#ef4444;--redbg:#3a1515;--pur:#a855f7;}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.4 system-ui,Segoe UI,Arial}
header{position:sticky;top:0;background:#0b1020ee;backdrop-filter:blur(6px);border-bottom:1px solid var(--line);padding:12px 18px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}
h1{font-size:16px;margin:0;letter-spacing:.5px}.dot{width:8px;height:8px;border-radius:50%;background:var(--green);display:inline-block;margin-right:6px;animation:p 1.6s infinite}
@keyframes p{50%{opacity:.3}}.mut{color:var(--mut)}.wrap{padding:16px 18px;max-width:1500px;margin:0 auto}
.row{display:grid;gap:14px}.kpi{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:6px}
.pill{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px;min-width:92px}
.pill b{font-size:20px;display:block}.pill span{color:var(--mut);font-size:11px;text-transform:uppercase;letter-spacing:.5px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.col{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px;min-height:60px}
.col h3{margin:0 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:var(--mut);display:flex;justify-content:space-between}
.t{background:var(--card2);border:1px solid var(--line);border-radius:8px;padding:7px 9px;margin-bottom:7px}
.t b{font-size:12px}.t .m{color:var(--mut);font-size:11px;margin-top:2px}
.sec{margin-top:20px}.sec h2{font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:var(--mut);margin:0 0 10px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.lane{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px}
.lane h4{margin:0 0 8px;font-size:13px}.run{display:flex;gap:6px;flex-wrap:wrap}
.chip{background:var(--card2);border:1px solid var(--line);border-radius:999px;padding:3px 9px;font-size:11px}
.chip.ip{border-color:var(--blue);color:#bcd2ff}.chip.as{border-color:var(--orange);color:#ffd79a}
.bar{height:7px;background:#0d1326;border-radius:6px;overflow:hidden;margin-top:5px}.bar i{display:block;height:100%;background:var(--blue)}
.b{font-size:12px;display:flex;justify-content:space-between;margin-top:8px}
.ev{font-size:12px;border-bottom:1px solid var(--line);padding:6px 0;display:grid;grid-template-columns:62px 130px 1fr;gap:8px;align-items:baseline}
.ev .k{font-weight:700}.q{background:var(--yelbg);border:1px solid var(--yel);border-radius:8px;padding:8px 10px;margin-bottom:8px;font-size:12px}
.badge{font-size:10px;padding:1px 6px;border-radius:6px;border:1px solid var(--line)}
.pushed{background:var(--greenbg);border-color:var(--green)}.needs_review,.in_review{background:var(--yelbg);border-color:var(--yel)}
.changes_requested,.blocked{background:var(--redbg);border-color:var(--red)}.assigned,.in_progress{background:#10203a;border-color:var(--blue)}
kbd{background:#0d1326;border:1px solid var(--line);border-radius:4px;padding:1px 5px;font-size:11px}
</style></head><body>
<header><h1>🎖️ SALIS ARMY — Live Board</h1><span class="mut"><span class="dot"></span><span id="when">connecting…</span></span>
<span class="mut" style="margin-left:auto">auto-refresh <kbd id="iv">5s</kbd> · read-only</span></header>
<div class="wrap">
  <div class="kpi" id="kpi"></div>
  <div class="sec"><h2>Pipeline</h2><div class="grid" id="board"></div></div>
  <div class="sec"><h2>Lanes (live)</h2><div class="cards" id="lanes"></div></div>
  <div class="sec"><h2>Subscription budgets</h2><div class="cards" id="budgets"></div></div>
  <div class="sec" id="qsec" style="display:none"><h2>Human queue — needs your answer</h2><div id="queue"></div></div>
  <div class="sec"><h2>Recent activity</h2><div id="events"></div></div>
</div>
<script>
const SHOW=['ready','assigned','in_progress','needs_review','in_review','changes_requested','approved','pushed','blocked'];
const esc=s=>(s||'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function hhmm(x){try{return new Date(x).toLocaleTimeString()}catch{return''}}
async function tick(){
 try{const r=await fetch('/api/state');const s=await r.json();
  document.getElementById('when').textContent='updated '+hhmm(s.now)+' · '+s.total+' tasks';
  const order=['pushed','needs_review','in_progress','assigned','ready','changes_requested','blocked'];
  document.getElementById('kpi').innerHTML=order.filter(k=>s.counts[k]).map(k=>
    '<div class="pill"><b>'+s.counts[k]+'</b><span>'+k.replace(/_/g,' ')+'</span></div>').join('')||'<span class=mut>no tasks</span>';
  document.getElementById('board').innerHTML=SHOW.map(st=>{const a=s.board[st]||[];if(!a.length&&!['ready','assigned','needs_review','pushed'].includes(st))return'';
    return '<div class="col"><h3><span>'+st.replace(/_/g,' ')+'</span><span>'+a.length+'</span></h3>'+
     a.map(t=>'<div class="t"><b>'+esc(t.id)+'</b><div class="m">'+esc(t.title||'').slice(0,60)+(t.agent?(' · '+t.agent+'@'+(t.device||'')):'')+'</div></div>').join('')+'</div>';}).join('');
  document.getElementById('lanes').innerHTML=s.lanes.map(d=>'<div class="lane"><h4>'+d.id+' <span class=mut>'+d.running.length+'/'+d.cap+' · '+d.agents.join(', ')+'</span></h4><div class="run">'+
    (d.running.map(r=>'<span class="chip '+(r.status==='in_progress'?'ip':'as')+'">'+esc(r.agent)+' · '+esc(r.id)+'</span>').join('')||'<span class=mut>idle</span>')+'</div></div>').join('');
  document.getElementById('budgets').innerHTML=s.budgets.map(b=>'<div class="lane"><div class="b"><b>'+b.id+(b.blocked?' 🚫':'')+'</b><span class=mut>'+b.pct+'% · '+b.requests+' req</span></div><div class="bar"><i style="width:'+Math.min(100,b.pct)+'%;background:'+(b.pct>90?'#ef4444':b.pct>60?'#eab308':'#3b82f6')+'"></i></div><div class=mut style="font-size:11px;margin-top:4px">'+b.tokens.toLocaleString()+' / '+b.budget.toLocaleString()+' tok</div></div>').join('');
  const q=s.queue||[];document.getElementById('qsec').style.display=q.length?'block':'none';
  document.getElementById('queue').innerHTML=q.map(x=>'<div class="q"><b>'+esc(x.taskId)+'</b> ['+esc(x.kind)+'] <span class=mut>'+esc(x.id)+'</span><br>'+esc(x.text)+'</div>').join('');
  document.getElementById('events').innerHTML=s.events.map(e=>'<div class="ev"><span class=mut>'+hhmm(e.at)+'</span><span class="k"><span class="badge '+e.kind+'">'+e.kind.replace(/_/g,' ')+'</span></span><span>'+esc(e.taskId)+(e.who?(' · '+esc(e.who)):'')+(e.summary?(' — '+esc(e.summary)):'')+'</span></div>').join('');
 }catch(e){document.getElementById('when').textContent='error: '+e.message}
}
tick();setInterval(tick,5000);
</script></body></html>`

http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/state')) {
    try {
      const s = await state()
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify(s))
    } catch (e) {
      res.writeHead(500, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: e.message }))
    }
    return
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(PAGE)
}).listen(PORT, () => {
  console.log(`SALIS ARMY live board → http://localhost:${PORT}  (reads the shared ledger; refreshes every 5s)`)
})
