import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const REPO = process.argv[2];
const OUT = process.argv[3];

function git(args, opts = {}) {
  return execFileSync('git', args, {
    cwd: REPO,
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
    ...opts,
  });
}

const raw = git(['for-each-ref', 'refs/heads', 'refs/remotes/origin',
  '--format=%(refname)|%(objectname)|%(committerdate:unix)|%(authorname)|%(subject)']);

const map = new Map();
for (const line of raw.split('\n')) {
  if (!line.trim()) continue;
  const [ref, sha, date, author, ...rest] = line.split('|');
  const subject = rest.join('|');
  let name, kind;
  if (ref.startsWith('refs/heads/')) { name = ref.slice(11); kind = 'local'; }
  else if (ref.startsWith('refs/remotes/origin/')) { name = ref.slice(20); kind = 'remote'; }
  else continue;
  if (name === 'HEAD') continue;
  if (!map.has(name)) map.set(name, { name, tips: {}, tipMeta: {} });
  const e = map.get(name);
  e.tips[kind] = sha;
  e.tipMeta[kind] = { sha, date: Number(date), author, subject };
}

const mainSha = git(['rev-parse', 'main']).trim();
const mainDate = Number(git(['log', '-1', '--format=%ct', 'main']).trim());

const rows = [];
for (const e of map.values()) {
  const kind = e.tips.local ? 'local' : 'remote';
  const tip = e.tips[kind];
  const meta = e.tipMeta[kind];
  const out = {
    name: e.name,
    refs: [e.tips.local ? 'local' : null, e.tips.remote ? 'remote' : null].filter(Boolean),
    tip: tip.slice(0, 12),
    tipDate: meta.date,
    tipAuthor: meta.author,
    tipSubject: meta.subject,
    localRemoteDiffer: !!(e.tips.local && e.tips.remote && e.tips.local !== e.tips.remote),
  };
  try {
    const [ahead, behind] = git(['rev-list', '--left-right', '--count', `main...${tip}`]).trim().split(/\s+/).map(Number);
    out.ahead = ahead; out.behind = behind; out.merged = ahead === 0;
  } catch { out.ahead = null; out.behind = null; out.merged = null; }
  try {
    out.base = git(['merge-base', 'main', tip]).trim().slice(0, 12);
    out.baseDate = Number(git(['log', '-1', '--format=%ct', out.base]).trim());
  } catch { out.base = null; out.baseDate = null; }
  try {
    const stat = git(['diff', '--numstat', out.base || 'main', tip]).trim();
    let files = 0, add = 0, del = 0;
    const paths = [];
    if (stat) for (const l of stat.split('\n')) {
      const [a, d, ...p] = l.split('\t');
      files++; paths.push(p.join('\t'));
      if (a !== '-') add += Number(a);
      if (d !== '-') del += Number(d);
    }
    out.files = files; out.add = add; out.del = del;
    out.dirs = {};
    for (const p of paths) {
      const parts = p.split('/');
      const key = parts.length > 1 ? parts.slice(0, 2).join('/') : parts[0];
      out.dirs[key] = (out.dirs[key] || 0) + 1;
    }
    out.paths = paths;
    const mainPaths = new Set(git(['diff', '--name-only', out.base || 'main', 'main']).trim().split('\n').filter(Boolean));
    out.overlap = paths.filter(p => mainPaths.has(p));
    out.overlapCount = out.overlap.length;
  } catch { out.files = null; }
  try {
    out.commits = Number(git(['rev-list', '--count', `${out.base || 'main'}..${tip}`]).trim());
    out.authors = Number(git(['shortlog', '-s', '-n', `${out.base || 'main'}..${tip}`]).trim().split('\n').filter(Boolean).length);
  } catch { out.commits = null; }
  rows.push(out);
}

rows.sort((a, b) => b.tipDate - a.tipDate);
fs.writeFileSync(OUT, JSON.stringify({ mainSha, mainDate, generatedAt: Date.now(), count: rows.length, rows }, null, 1));
console.log(`branches=${rows.length} main=${mainSha.slice(0, 12)} out=${OUT}`);
