#!/usr/bin/env node
// control.mjs — Documentation-repair task tracker CLI + dashboard
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STATE_FILE = process.env.SALIS_STATE_FILE || join(__dirname, 'tasks.json');
const PORT = 8787;
const STALE_MINUTES = 15;
const TOKEN = process.env.SALIS_DASHBOARD_TOKEN || '';

const COMMANDS = ['start', 'progress', 'blocked', 'failed', 'done', 'status', 'serve'];

// ── State helpers ──────────────────────────────────────────────────────────────

function loadState() {
  return JSON.parse(readFileSync(STATE_FILE, 'utf-8'));
}

function saveState(state) {
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function findTask(state, id) {
  return state.tasks.find(t => t.id === id);
}

function isStale(task) {
  if (task.status !== 'RUNNING') return false;
  const elapsed = (Date.now() - task.lastUpdate) / 1000 / 60;
  return elapsed >= STALE_MINUTES;
}

function buildResponse(state) {
  return state.tasks.map(t => {
    const stale = isStale(t);
    return { ...t, stale };
  });
}

// ── Subcommand handlers ───────────────────────────────────────────────────────

function cmdStart(id, model, note) {
  const state = loadState();
  const task = findTask(state, id);
  if (!task) throw new Error(`Task ${id} not found`);

  if (task.status === 'RUNNING') throw new Error(`${id} is already RUNNING`);
  if (task.status === 'DONE') throw new Error(`${id} is already DONE`);

  // Sequential dependency: DOC-N cannot start until DOC-(N-1) is DONE.
  // DOC-03 and DOC-09 are already DONE out of order, so their own
  // predecessors are checked but their DONE state satisfies the chain.
  const num = parseInt(id.replace('DOC-', ''), 10);
  if (num > 1) {
    const prevId = `DOC-${String(num - 1).padStart(2, '0')}`;
    const prev = findTask(state, prevId);
    if (prev && prev.status !== 'DONE') {
      throw new Error(`${id} cannot start: ${prevId} is ${prev.status} (must be DONE)`);
    }
  }

  task.status = 'RUNNING';
  task.model = model || task.model;
  task.progress = 0;
  task.startedAt = Date.now();
  task.lastUpdate = Date.now();
  if (note) task.note = note;
  saveState(state);
  return { ok: true, task: { id: task.id, status: task.status } };
}

function cmdProgress(id, progress, note) {
  const state = loadState();
  const task = findTask(state, id);
  if (!task) throw new Error(`Task ${id} not found`);

  if (task.status !== 'RUNNING' && task.status !== 'BLOCKED') {
    throw new Error(`${id} cannot update progress: status is ${task.status} (must be RUNNING or BLOCKED)`);
  }

  const p = parseInt(progress, 10);
  if (isNaN(p) || p < 0 || p > 99) throw new Error('Progress must be 0–99');

  // BLOCKED can resume with progress
  if (task.status === 'BLOCKED') {
    task.status = 'RUNNING';
  }

  if (p <= (task.progress || 0)) {
    throw new Error(`Progress must increase (current: ${task.progress}, given: ${p})`);
  }

  task.progress = p;
  task.lastUpdate = Date.now();
  if (note) task.note = note;
  saveState(state);
  return { ok: true, task: { id: task.id, status: task.status, progress: task.progress } };
}

function cmdBlocked(id, note) {
  const state = loadState();
  const task = findTask(state, id);
  if (!task) throw new Error(`Task ${id} not found`);

  if (task.status !== 'RUNNING') throw new Error(`${id} cannot be blocked: status is ${task.status}`);
  task.status = 'BLOCKED';
  task.lastUpdate = Date.now();
  if (note) task.note = note;
  saveState(state);
  return { ok: true, task: { id: task.id, status: task.status } };
}

function cmdFailed(id, note) {
  const state = loadState();
  const task = findTask(state, id);
  if (!task) throw new Error(`Task ${id} not found`);

  task.status = 'FAILED';
  task.lastUpdate = Date.now();
  if (note) task.note = note;
  saveState(state);
  return { ok: true, task: { id: task.id, status: task.status } };
}

function cmdDone(id, note, evidence) {
  const state = loadState();
  const task = findTask(state, id);
  if (!task) throw new Error(`Task ${id} not found`);

  if (task.status !== 'RUNNING') {
    throw new Error(`${id} cannot be marked done: status is ${task.status} (must be RUNNING)`);
  }

  if (!evidence || evidence.trim() === '') {
    throw new Error('Evidence is required (--evidence <report>)');
  }

  task.status = 'DONE';
  task.progress = 100;
  task.lastUpdate = Date.now();
  task.doneAt = Date.now();
  if (note) task.note = note;
  if (evidence) task.evidence = evidence;
  saveState(state);
  return { ok: true, task: { id: task.id, status: task.status, evidence: task.evidence } };
}

function cmdStatus() {
  const state = loadState();
  return { tasks: buildResponse(state) };
}

// ── HTTP dashboard server ──────────────────────────────────────────────────────

function htmlDashboard(state) {
  const tasks = buildResponse(state);
  const rows = tasks.map(t => {
    const staleLabel = t.stale ? ' [STALE]' : '';
    const statusColor = { QUEUED: '#888', RUNNING: '#0a8', BLOCKED: '#f80', FAILED: '#d44', DONE: '#3a6' }[t.status] || '#888';
    return `<tr>
      <td>${t.id}</td>
      <td style="color:${statusColor}">${t.status}${staleLabel}</td>
      <td>${t.progress ?? 0}%</td>
      <td>${t.note || ''}</td>
      <td>${t.evidence || ''}</td>
    </tr>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html>
<head>
  <title>DOC Repair Tracker</title>
  <meta http-equiv="refresh" content="3">
  <style>
    body { font-family: monospace; margin: 2rem; background: #111; color: #eee; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #333; padding: 6px 10px; text-align: left; }
    th { background: #222; }
    tr:nth-child(even) { background: #1a1a1a; }
  </style>
</head>
<body>
  <h1>DOC Repair Tracker</h1>
  <table>
    <thead><tr><th>ID</th><th>Status</th><th>Progress</th><th>Note</th><th>Evidence</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p><em>Polls every 3 seconds</em></p>
</body>
</html>`;
}

function startServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

    // Read endpoint: no auth required
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/docs')) {
      const state = loadState();
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(htmlDashboard(state));
      return;
    }

    // Write endpoints: require auth. Unauthenticated writes are refused
    // unless SALIS_DASHBOARD_TOKEN is set and the request carries it.
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      if (!TOKEN || req.headers['authorization'] !== `Bearer ${TOKEN}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'UNAUTHENTICATED_WRITE_REFUSED' }));
        return;
      }
    }

    // API status endpoint
    if (req.method === 'GET' && url.pathname === '/api/status') {
      const state = loadState();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ tasks: buildResponse(state) }));
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Dashboard running at http://127.0.0.1:${PORT}/docs`);
  });
}

// ── CLI parser ────────────────────────────────────────────────────────────────

function parseArgs(args) {
  const result = { subcommand: null, id: null, flags: {} };
  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (!result.subcommand && !arg.startsWith('--')) {
      result.subcommand = arg;
    } else if (arg.startsWith('--')) {
      const key = arg.replace(/^--/, '');
      result.flags[key] = args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[++i] : true;
    } else if (!result.subcommand) {
      result.subcommand = arg;
    } else if (!result.id) {
      result.id = arg;
    }
    i++;
  }
  return result;
}

// ── Main ──────────────────────────────────────────────────────────────────────

function main() {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.length === 0) {
    console.error(`Usage: node control.mjs <${COMMANDS.join('|')}> [args...]`);
    process.exit(1);
  }

  const { subcommand, id, flags } = parseArgs(rawArgs);

  if (!COMMANDS.includes(subcommand)) {
    console.error(`Unknown command: ${subcommand}`);
    console.error(`Available: ${COMMANDS.join(', ')}`);
    process.exit(1);
  }

  try {
    let result;
    switch (subcommand) {
      case 'start':
        if (!id) throw new Error('Usage: start <ID> --model <m> [--note <n>]');
        result = cmdStart(id, flags.model, flags.note);
        console.log(JSON.stringify(result));
        break;
      case 'progress':
        if (!id) throw new Error('Usage: progress <ID> --progress <0-99> [--note <n>]');
        result = cmdProgress(id, flags.progress, flags.note);
        console.log(JSON.stringify(result));
        break;
      case 'blocked':
        if (!id) throw new Error('Usage: blocked <ID> [--note <n>]');
        result = cmdBlocked(id, flags.note);
        console.log(JSON.stringify(result));
        break;
      case 'failed':
        if (!id) throw new Error('Usage: failed <ID> [--note <n>]');
        result = cmdFailed(id, flags.note);
        console.log(JSON.stringify(result));
        break;
      case 'done':
        if (!id) throw new Error('Usage: done <ID> --note <n> --evidence <report>');
        result = cmdDone(id, flags.note, flags.evidence);
        console.log(JSON.stringify(result));
        break;
      case 'status':
        result = cmdStatus();
        console.log(JSON.stringify(result, null, 2));
        break;
      case 'serve':
        startServer();
        break;
    }
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(1);
  }
}

main();
