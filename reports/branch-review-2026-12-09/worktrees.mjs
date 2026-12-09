import { execFile } from 'node:child_process';
import fs from 'node:fs';

const REPO = process.argv[2];
const OUT = process.argv[3];

function git(args, cwd = REPO, timeout = 90000) {
  return new Promise((resolve) => {
    execFile('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout }, (err, stdout, stderr) => {
      resolve({ code: err ? 1 : 0, stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

const log = fs.createWriteStream(OUT.replace(/\.json$/, '.log'), { flags: 'a' });
const w = (m) => { log.write(`${new Date().toISOString()} ${m}\n`); };

const pw = (await git(['worktree', 'list', '--porcelain'])).stdout;
const entries = [];
let cur = {};
for (const line of pw.split('\n')) {
  if (!line.trim()) { if (cur.worktree) entries.push(cur); cur = {}; continue; }
  const [k, ...v] = line.split(' ');
  cur[k] = v.join(' ');
}
if (cur.worktree) entries.push(cur);

w(`worktrees=${entries.length}`);

const originHeads = new Set((await git(['for-each-ref', 'refs/remotes/origin', '--format=%(refname:short)'])).stdout.split('\n').filter(Boolean));

const rows = [];
let i = 0;
async function one(e) {
  const path = e.worktree;
  const r = { path, head: e.HEAD ? e.HEAD.slice(0, 12) : null, branch: e.branch ? e.branch.replace('refs/heads/', '') : null, detached: !e.branch, locked: !!e.locked, prunable: !!e.prunable };
  r.exists = fs.existsSync(path);
  r.insideRepo = path.startsWith(REPO.replace(/\\/g, '/').replace(/\/$/, '') + '/') || path.startsWith(REPO + '\\') || path.replace(/\\/g, '/').includes('/SalisAuto-Unified/');
  if (r.exists) {
    const st = await git(['status', '--porcelain'], path, 120000);
    const lines = st.stdout.split('\n').filter(Boolean);
    r.dirty = lines.length;
    const lg = await git(['log', '-1', '--format=%ct|%s'], path);
    const [d, s] = lg.stdout.split('|');
    r.tipDate = d ? new Date(Number(d) * 1000).toISOString().slice(0, 10) : null;
    r.tipSubject = (s || '').slice(0, 90);
  } else { r.dirty = null; r.tipSubject = '(path missing)'; }
  r.branchOnOrigin = r.branch ? originHeads.has(r.branch) : null;
  rows.push(r);
  i++;
  if (i % 10 === 0) w(`progress ${i}/${entries.length}`);
}

const CONC = 4;
let idx = 0;
async function worker() {
  while (true) {
    const k = idx++;
    if (k >= entries.length) return;
    await one(entries[k]);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));

const tipCount = {};
for (const r of rows) tipCount[r.head] = (tipCount[r.head] || 0) + 1;
for (const r of rows) r.duplicateTip = tipCount[r.head] > 1;

const byBranch = {};
for (const r of rows) if (r.branch) byBranch[r.branch] = (byBranch[r.branch] || 0) + 1;
for (const r of rows) r.branchShared = r.branch ? byBranch[r.branch] > 1 : false;

const summary = {
  total: rows.length,
  dirty: rows.filter((r) => (r.dirty || 0) > 0).length,
  dirtyCounts: rows.filter((r) => (r.dirty || 0) > 0).map((r) => ({ path: r.path, dirty: r.dirty })),
  missing: rows.filter((r) => !r.exists).map((r) => r.path),
  detached: rows.filter((r) => r.detached).length,
  locked: rows.filter((r) => r.locked).map((r) => r.path),
  prunable: rows.filter((r) => r.prunable).map((r) => r.path),
  duplicateTips: rows.filter((r) => r.duplicateTip).length,
  sharedBranches: rows.filter((r) => r.branchShared).length,
  branchNotOnOrigin: rows.filter((r) => r.branch && !r.branchOnOrigin).map((r) => ({ path: r.path, branch: r.branch })),
  outsideRepo: rows.filter((r) => !r.insideRepo).map((r) => r.path),
};
fs.writeFileSync(OUT, JSON.stringify({ summary, rows }, null, 1));
w(`done rows=${rows.length}`);
console.log(JSON.stringify(summary, null, 1).slice(0, 2200));
