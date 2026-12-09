import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const REPO = process.argv[2];
const OUTDIR = process.argv[3];
const CONC = Number(process.argv[4] || 6);
const BASE = process.argv[5] || 'origin/main';

function git(args, timeout = 180000) {
  return new Promise((resolve) => {
    execFile('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout }, (err, stdout, stderr) => {
      resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

fs.mkdirSync(OUTDIR, { recursive: true });
const log = (m) => fs.appendFileSync(path.join(OUTDIR, 'scan.log'), `${new Date().toISOString()} ${m}\n`);

const raw = (await git(['for-each-ref', 'refs/heads', 'refs/remotes/origin',
  `--format=%(refname)|%(objectname)|%(committerdate:unix)|%(authorname)|%(subject)|%(ahead-behind:${BASE})`])).stdout;

const map = new Map();
for (const line of raw.split('\n')) {
  if (!line.trim()) continue;
  const parts = line.split('|');
  const [ref, sha, date, author, subject, ab] = parts;
  let name, kind;
  if (ref.startsWith('refs/heads/')) { name = ref.slice(11); kind = 'local'; }
  else if (ref.startsWith('refs/remotes/origin/')) { name = ref.slice(20); kind = 'remote'; }
  else continue;
  if (name === 'HEAD') continue;
  const [ahead, behind] = String(ab || '0 0').trim().split(/\s+/).map(Number);
  if (!map.has(name)) map.set(name, { name, tips: {}, meta: {}, ahead, behind });
  const e = map.get(name);
  e.tips[kind] = sha;
  e.meta[kind] = { sha, date: Number(date), author, subject, ahead, behind };
}

const mainSha = (await git(['rev-parse', BASE])).stdout.trim();
const rows = [];
const results = new Map();

const list = [...map.values()].map((e) => {
  const kind = e.tips.local ? 'local' : 'remote';
  const m = e.meta[kind];
  return {
    name: e.name,
    refs: [e.tips.local ? 'local' : null, e.tips.remote ? 'remote' : null].filter(Boolean),
    tip: e.tips[kind],
    tipDate: m.date, tipAuthor: m.author, tipSubject: m.subject,
    ahead: m.ahead, behind: m.behind, merged: m.ahead === 0,
    localRemoteDiffer: !!(e.tips.local && e.tips.remote && e.tips.local !== e.tips.remote),
  };
});

log(`start branches=${list.length} main=${mainSha}`);

let idx = 0, done = 0;
async function worker() {
  while (true) {
    const i = idx++;
    if (i >= list.length) return;
    const b = list[i];
    // local and remote tips may differ; scan the newest of the two
    let tip = b.tip;
    if (b.localRemoteDiffer) {
      const lt = map.get(b.name).meta.local, rt = map.get(b.name).meta.remote;
      if (rt.date > lt.date) tip = rt.sha;
    }
    b.scannedTip = tip.slice(0, 12);
    if (b.ahead === 0) { b.base = tip.slice(0, 12); b.baseDate = b.tipDate; b.files = 0; b.add = 0; b.del = 0; b.conflicts = []; b.subjects = []; b.commits = 0; }
    else {
      const mb = await git(['merge-base', BASE, tip]);
      if (mb.code === 0) {
        b.base = mb.stdout.trim().slice(0, 12);
        const bd = await git(['log', '-1', '--format=%ct', b.base]);
        b.baseDate = Number(bd.stdout.trim()) || null;
      } else { b.base = null; b.baseDate = null; }
      const base = b.base || BASE;
      const ns = await git(['diff-tree', '-r', '--numstat', '--no-renames', base, tip]);
      let files = 0, add = 0, del = 0; const paths = [];
      for (const l of ns.stdout.split('\n')) {
        if (!l.trim()) continue;
        const [a, d, ...p] = l.split('\t');
        files++; if (paths.length < 5000) paths.push(p.join('\t'));
        if (a !== '-') add += Number(a);
        if (d !== '-') del += Number(d);
      }
      b.files = files; b.add = add; b.del = del; b.paths = paths;
      const dirs = {};
      for (const p of paths) { const q = p.split('/'); const k = q.length > 1 ? q.slice(0, 2).join('/') : q[0]; dirs[k] = (dirs[k] || 0) + 1; }
      b.dirs = dirs;
      const lg = await git(['log', '--format=%s', '-n', '20', `${base}..${tip}`]);
      b.subjects = lg.stdout.split('\n').filter(Boolean);
      b.commits = Number((await git(['rev-list', '--count', `${base}..${tip}`])).stdout.trim()) || b.subjects.length;
      const mt = await git(['merge-tree', '--write-tree', '--name-only', BASE, tip], 300000);
      const linesOut = mt.stdout.split('\n').filter(Boolean);
      b.conflicts = mt.code === 1 ? linesOut.slice(1) : [];
      b.mergeTreeCode = mt.code;
      if (mt.code !== 0 && mt.code !== 1) b.mergeTreeError = (mt.stderr || '').slice(0, 300);
    }
    results.set(b.name, b);
    done++;
    if (done % 25 === 0) log(`progress ${done}/${list.length}`);
  }
}

await Promise.all(Array.from({ length: CONC }, worker));
const ordered = list.map((b) => results.get(b.name)).filter(Boolean);
fs.writeFileSync(path.join(OUTDIR, 'inventory.json'), JSON.stringify({ mainSha, count: ordered.length, rows: ordered }, null, 1));
log(`done ${ordered.length}`);
console.log(`done ${ordered.length} -> ${path.join(OUTDIR, 'inventory.json')}`);
